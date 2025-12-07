'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { useToast } from '@/hooks/use-toast';
import { useFirestore, useCollection } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Save, Trash2 } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { format, parseISO } from 'date-fns';

const formSchema = z.object({
  title: z.string().min(1, "Title is required."),
  description: z.string().optional(),
  startTime: z.string().min(1, 'Start time is required.'),
  endTime: z.string().min(1, 'End time is required.'),
  relatedLeadId: z.string().optional(),
  leadType: z.enum(['seller', 'buyer']).optional(),
  location: z.string().optional(),
});

type AppointmentFormValues = z.infer<typeof formSchema>;

interface AppointmentFormProps {
  initialData?: Partial<AppointmentFormValues> & { id?: string };
  onSubmitSuccess: () => void;
  onDelete: () => void;
}

export function AppointmentForm({ initialData, onSubmitSuccess, onDelete }: AppointmentFormProps) {
  const { toast } = useToast();
  const firestore = useFirestore();

  const sellerLeadsCol = useMemo(() => firestore ? collection(firestore, 'sellerLeads') : null, [firestore]);
  const { data: sellerLeads } = useCollection(sellerLeadsCol);

  const buyersCol = useMemo(() => firestore ? collection(firestore, 'buyers') : null, [firestore]);
  const { data: buyers } = useCollection(buyersCol);
  
  const allLeads = useMemo(() => {
    const sellers = sellerLeads?.map(lead => ({ id: lead.id, name: `${lead.sellerFullName} (Seller)`, type: 'seller' })) || [];
    const buyerLeads = buyers?.map(lead => ({ id: lead.id, name: `${lead.name} (Buyer)`, type: 'buyer' })) || [];
    return [...sellers, ...buyerLeads].sort((a, b) => a.name.localeCompare(b.name));
  }, [sellerLeads, buyers]);

  const toDatetimeLocal = (isoString: string | undefined) => {
    if (!isoString) return '';
    try {
        const date = parseISO(isoString);
        // format to 'YYYY-MM-DDTHH:mm' which is required by datetime-local input
        return format(date, "yyyy-MM-dd'T'HH:mm");
    } catch(e) {
        return '';
    }
  }

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        ...initialData,
        startTime: toDatetimeLocal(initialData?.startTime),
        endTime: toDatetimeLocal(initialData?.endTime)
    }
  });

  useEffect(() => {
    if (initialData) {
      form.reset({
        ...initialData,
        startTime: toDatetimeLocal(initialData.startTime),
        endTime: toDatetimeLocal(initialData.endTime),
      });
    }
  }, [initialData, form]);
  
  const handleLeadChange = (value: string) => {
      const [leadId, leadType] = value.split('|');
      form.setValue('relatedLeadId', leadId);
      form.setValue('leadType', leadType as 'seller' | 'buyer');
  }

  async function onSubmit(values: AppointmentFormValues) {
    if (!firestore) {
      toast({ variant: 'destructive', title: 'Error', description: 'Database not connected.' });
      return;
    }

    const appointmentData = {
        ...values,
        startTime: new Date(values.startTime).toISOString(),
        endTime: new Date(values.endTime).toISOString(),
    };
    
    const appointmentsCol = collection(firestore, 'appointments');

    if (initialData?.id) {
        const docRef = doc(appointmentsCol, initialData.id);
        setDocumentNonBlocking(docRef, appointmentData, { merge: true });
        toast({ title: 'Success!', description: 'Appointment updated successfully!' });
    } else {
        addDocumentNonBlocking(appointmentsCol, { ...appointmentData, status: 'scheduled', createdAt: new Date().toISOString() });
        toast({ title: 'Success!', description: 'Appointment created successfully!' });
    }
    
    onSubmitSuccess();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
        <div className="grid gap-6">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Final Walkthrough with John Doe" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="relatedLeadId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Associate with Lead (Optional)</FormLabel>
                <Select onValueChange={handleLeadChange} value={`${field.value}|${form.watch('leadType')}`}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a lead..." />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="|">None</SelectItem>
                    {allLeads.map(lead => (
                      <SelectItem key={lead.id} value={`${lead.id}|${lead.type}`}>
                        {lead.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className='grid grid-cols-2 gap-4'>
            <FormField
              control={form.control}
              name="startTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Start Time</FormLabel>
                  <FormControl>
                    <Input type="datetime-local" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="endTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>End Time</FormLabel>
                  <FormControl>
                    <Input type="datetime-local" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <FormControl>
                  <Input placeholder="123 Main St, Anytown" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description / Notes</FormLabel>
                <FormControl>
                  <Textarea placeholder="e.g., Bring final contract and keys." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex justify-between items-center">
            {initialData?.id ? (
                <Button type="button" variant="destructive" onClick={onDelete}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                </Button>
            ) : <div />}
          <Button type="submit">
            <Save className="mr-2 h-4 w-4" />
            {initialData?.id ? 'Update Appointment' : 'Save Appointment'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
