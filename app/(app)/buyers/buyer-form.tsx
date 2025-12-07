"use client";

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { PlusCircle } from 'lucide-react';

const formSchema = z.object({
  name: z.string().min(1, 'Full name is required'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().min(1, 'Phone number is required'),
  location: z.string().min(1, 'Desired city is required'),
  homeType: z.enum(['singlewide', 'doublewide', 'any']),
  priceRange: z.string().min(1, 'Price range is required'),
  windZone: z.enum(['I', 'II', 'III']),
  status: z.enum(['new', 'contacted', 'pre-approved', 'touring', 'offer-made', 'under-contract', 'closed', 'inactive']).default('new'),
  contactNotes: z.string().optional(),
  source: z.string().optional(),
  createdAt: z.string().optional(),
});

type BuyerFormValues = z.infer<typeof formSchema>;

interface BuyerFormProps {
  initialData?: Partial<BuyerFormValues> & { id?: string };
  onSubmitSuccess: () => void;
}

export function BuyerForm({ initialData, onSubmitSuccess }: BuyerFormProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  
  const toDatetimeLocal = (isoString: string | undefined) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      // format to 'YYYY-MM-DDTHH:mm' which is required by datetime-local input
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch(e) {
        return '';
    }
  }

  const form = useForm<BuyerFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        ...initialData,
        createdAt: toDatetimeLocal(initialData?.createdAt) || toDatetimeLocal(new Date().toISOString()),
        status: initialData?.status || 'new',
        homeType: initialData?.homeType || 'any',
        windZone: initialData?.windZone || 'I',
        priceRange: initialData?.priceRange || '$50k - $80k',
    },
  });

  useEffect(() => {
    if (initialData) {
      form.reset({
        ...initialData,
        createdAt: toDatetimeLocal(initialData.createdAt),
      });
    }
  }, [initialData, form]);

  async function onSubmit(values: BuyerFormValues) {
    if (!firestore) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not connect to the database. Please try again later.',
      });
      return;
    }

    const buyersCol = collection(firestore, 'buyers');
    
    const submissionData = {
        ...values,
        createdAt: values.createdAt ? new Date(values.createdAt).toISOString() : new Date().toISOString()
    };

    if (initialData?.id) {
      const docRef = doc(buyersCol, initialData.id);
      const updatedData = { ...submissionData, updatedAt: new Date().toISOString() };
      setDocumentNonBlocking(docRef, updatedData, { merge: true });
      toast({ title: 'Success!', description: 'Buyer lead updated successfully!' });
    } else {
      addDocumentNonBlocking(buyersCol, submissionData);
      toast({ title: 'Success!', description: 'Buyer lead created successfully!' });
    }

    onSubmitSuccess();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input placeholder="John Doe" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone Number</FormLabel>
                <FormControl>
                  <Input placeholder="(555) 123-4567" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
           <FormField
            control={form.control}
            name="createdAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date Lead Submitted</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email Address</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="john.doe@example.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Desired City for Home</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Anytown" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
           <FormField
            control={form.control}
            name="priceRange"
            render={({ field }) => (
                <FormItem>
                  <FormLabel>Price Range</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a price range" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="< $30k">&lt; $30,000</SelectItem>
                      <SelectItem value="$30k - $50k">$30,000 - $50,000</SelectItem>
                      <SelectItem value="$50k - $80k">$50,000 - $80,000</SelectItem>
                      <SelectItem value="$80k - $120k">$80,000 - $120,000</SelectItem>
                      <SelectItem value="$120k+">$120,000+</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="homeType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Home Type</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select home type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    <SelectItem value="singlewide">Singlewide</SelectItem>
                    <SelectItem value="doublewide">Doublewide</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="windZone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Wind Zone</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select wind zone" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="I">Zone I</SelectItem>
                    <SelectItem value="II">Zone II</SelectItem>
                    <SelectItem value="III">Zone III</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="source"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Source</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a source" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="Google">Google</SelectItem>
                    <SelectItem value="Facebook">Facebook</SelectItem>
                    <SelectItem value="Referral">Referral</SelectItem>
                    <SelectItem value="Yard Sign">Yard Sign</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="new">New</SelectItem>
                    <SelectItem value="contacted">Contacted</SelectItem>
                    <SelectItem value="pre-approved">Pre-Approved</SelectItem>
                    <SelectItem value="touring">Touring</SelectItem>
                    <SelectItem value="offer-made">Offer Made</SelectItem>
                    <SelectItem value="under-contract">Under Contract</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="contactNotes"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
                <FormLabel>Contact Notes</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Add any notes about conversations or preferences..."
                    className="min-h-[100px]"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="lg">
            <PlusCircle className="mr-2 h-4 w-4" />
            {initialData?.id ? 'Update Buyer' : 'Create Buyer'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
