'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useFirestore, useCollection, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { Save, Camera } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { v4 as uuidv4 } from 'uuid';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CameraCapture } from '@/components/camera-capture';

const expenseTypes = {
  cash_advance: {
    label: "💵 Cash Advance",
    subTypes: ["deal_advance"]
  },
  transportation: {
    label: "🚗 Transportation",
    subTypes: ["fuel", "tolls", "parking", "vehicle_maintenance", "car_repairs", "insurance", "registration"]
  },
  meals_entertainment: {
    label: "🍽️ Meals & Entertainment",
    subTypes: ["client_meals", "team_meals", "business_meals", "coffee_meetings"]
  },
  business_ops: {
    label: "💼 Business Operations",
    subTypes: ["office_supplies", "software", "phone", "internet", "marketing", "advertising"]
  },
  property_expenses: {
    label: "🏠 Property & Deal Expenses",
    subTypes: ["closing_costs", "repairs", "permits", "inspections", "utilities", "property_taxes"]
  },
  travel: {
    label: "✈️ Travel & Accommodation",
    subTypes: ["airfare", "hotel", "rental_car", "mileage", "lodging"]
  },
  professional_services: {
    label: "👔 Professional Services",
    subTypes: ["legal_fees", "accounting", "consulting", "photography", "contractor"]
  },
  taxes_fees: {
    label: "💰 Taxes & Fees",
    subTypes: ["income_tax", "sales_tax", "property_tax", "license_fees", "fuel_tax_payments"]
  },
  other: {
    label: "📦 Other Expenses",
    subTypes: ["custom"]
  }
};

const formSchema = z.object({
  category: z.string().min(1, "Please select a category."),
  subType: z.string().min(1, "Please select a specific type."),
  amount: z.coerce.number().min(0.01, 'Amount must be greater than 0.'),
  description: z.string().min(1, 'Description is required.'),
  date: z.string().min(1, 'Date is required.'),
  dealId: z.string().optional(),
  status: z.enum(['pending', 'approved', 'rejected', 'reimbursed']),
  receiptUrl: z.string().optional(),
  vendor: z.string().optional(),
  paymentMethod: z.enum(['credit_card', 'cash', 'check', 'bank_transfer']).optional(),
  referenceNumber: z.string().optional(),
});

type ExpenseFormValues = z.infer<typeof formSchema>;

interface ExpenseFormProps {
  initialData?: Partial<ExpenseFormValues> & { id?: string };
  onSubmitSuccess: () => void;
}

export function ExpenseForm({ initialData, onSubmitSuccess }: ExpenseFormProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const { user } = useUser();
  const [isUploading, setIsUploading] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);


  const sellerLeadsCol = useMemo(() => firestore ? collection(firestore, 'sellerLeads') : null, [firestore]);
  const { data: sellerLeads } = useCollection(sellerLeadsCol);

  const buyersCol = useMemo(() => firestore ? collection(firestore, 'buyers') : null, [firestore]);
  const { data: buyers } = useCollection(buyersCol);
  
  const allDeals = useMemo(() => {
    const sellers = sellerLeads?.map(lead => ({ id: lead.id, name: `${lead.sellerFullName} (Seller)` })) || [];
    const buyerLeads = buyers?.map(lead => ({ id: lead.id, name: `${lead.name} (Buyer)` })) || [];
    return [...sellers, ...buyerLeads].sort((a, b) => a.name.localeCompare(b.name));
  }, [sellerLeads, buyers]);

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData || {
        status: 'pending',
        date: new Date().toISOString().split('T')[0],
        amount: 0,
    },
  });
  
  useEffect(() => {
    if (initialData) {
      form.reset({
        ...initialData,
        date: initialData.date ? new Date(initialData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
      });
    }
  }, [initialData, form]);

  const selectedCategory = form.watch('category');
  const subTypes = selectedCategory ? expenseTypes[selectedCategory as keyof typeof expenseTypes]?.subTypes : [];

  const uploadFile = async (file: File): Promise<string> => {
    const storage = getStorage();
    const fileId = uuidv4();
    const storageRef = ref(storage, `receipts/${fileId}-${file.name}`);
    const snapshot = await uploadBytes(storageRef, file);
    return getDownloadURL(snapshot.ref);
  };
  
  const handlePhotoCaptured = (photo: File) => {
    setReceiptFile(photo);
    setShowCameraModal(false);
    toast({ title: 'Photo captured!', description: 'The receipt photo is ready to be saved with the expense.'});
  };

  async function onSubmit(values: ExpenseFormValues) {
    if (!firestore || !user) {
      toast({ variant: 'destructive', title: 'Error', description: 'You must be logged in to record an expense.' });
      return;
    }
    
    setIsUploading(true);
    
    try {
        let receiptUrl = values.receiptUrl;
        if (receiptFile) {
            receiptUrl = await uploadFile(receiptFile);
        }

        const expenseData = {
            ...values,
            userId: user.uid,
            receiptUrl,
            updatedAt: new Date().toISOString()
        };

        const expensesCol = collection(firestore, 'expenses');
        let expenseDocRef;

        if (initialData?.id) {
            expenseDocRef = doc(expensesCol, initialData.id);
            setDocumentNonBlocking(expenseDocRef, expenseData, { merge: true });
            toast({ title: 'Success!', description: 'Expense updated successfully!' });
        } else {
            const newExpenseDoc = await addDocumentNonBlocking(expensesCol, { ...expenseData, createdAt: new Date().toISOString() });
            expenseDocRef = newExpenseDoc;
            toast({ title: 'Success!', description: 'Expense logged successfully!' });
        }

        // Handle Personal Advance creation
        if (values.category === 'cash_advance' && expenseDocRef) {
          const personalAdvancesCol = collection(firestore, 'personal_advances');
          const advanceData = {
            userId: user.uid,
            dealId: values.dealId,
            totalAmount: values.amount,
            amountRepaid: 0,
            remainingBalance: values.amount,
            advanceDate: values.date,
            status: 'active',
            expenses: [expenseDocRef.id],
            createdAt: new Date().toISOString(),
          };
          const advanceDoc = await addDocumentNonBlocking(personalAdvancesCol, advanceData);

          // Foundation for Promissory Note
          const promissoryNotesCol = collection(firestore, 'promissory_notes');
          const noteData = {
            advanceId: advanceDoc.id,
            dealId: values.dealId,
            borrowerName: user.displayName || user.email,
            borrowerEmail: user.email,
            amount: values.amount,
            status: 'draft',
            createdAt: new Date().toISOString(),
          }
          await addDocumentNonBlocking(promissoryNotesCol, noteData);
          toast({
            title: 'Personal Advance Logged',
            description: 'A promissory note draft has been created.',
          });
        }
        
        onSubmitSuccess();
    } catch(e) {
        toast({ variant: 'destructive', title: 'Error', description: 'Failed to save expense.' });
    } finally {
        setIsUploading(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid md:grid-cols-2 gap-6">
            <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Expense Category</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a category" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {Object.entries(expenseTypes).map(([key, value]) => (
                                    <SelectItem key={key} value={key}>{value.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )}
            />
             <FormField
                control={form.control}
                name="subType"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Specific Expense Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={!selectedCategory}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a specific type" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {subTypes?.map(subType => (
                                     <SelectItem key={subType} value={subType} className="capitalize">{subType.replace(/_/g, ' ')}</SelectItem>
                                ))}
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
                                    <SelectValue placeholder="Select a status" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="approved">Approved</SelectItem>
                                <SelectItem value="rejected">Rejected</SelectItem>
                                <SelectItem value="reimbursed">Reimbursed</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )}
            />
             <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Date</FormLabel>
                        <FormControl>
                            <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Amount</FormLabel>
                        <FormControl>
                           <Input type="number" placeholder="0.00" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="dealId"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Associated Deal (Optional)</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a deal..." />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="general">General Business Expense</SelectItem>
                                {allDeals.map(deal => (
                                    <SelectItem key={deal.id} value={deal.id}>
                                        {deal.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                    <FormItem className="md:col-span-2">
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                           <Textarea placeholder="e.g., Permit fees for 123 Main St" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>

        <Accordion type="single" collapsible>
            <AccordionItem value="additional-details">
                <AccordionTrigger>Additional Details</AccordionTrigger>
                <AccordionContent className="grid md:grid-cols-2 gap-6 pt-4">
                     <FormField
                        control={form.control}
                        name="vendor"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Vendor/Provider</FormLabel>
                                <FormControl>
                                <Input placeholder="e.g., The Home Depot" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                     <FormField
                        control={form.control}
                        name="paymentMethod"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Payment Method</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select a payment method" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        <SelectItem value="credit_card">Credit Card</SelectItem>
                                        <SelectItem value="cash">Cash</SelectItem>
                                        <SelectItem value="check">Check</SelectItem>
                                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                     <FormField
                        control={form.control}
                        name="referenceNumber"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Reference Number</FormLabel>
                                <FormControl>
                                <Input placeholder="Transaction or check #" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="receipt-documentation">
                 <AccordionTrigger>Receipt Documentation</AccordionTrigger>
                 <AccordionContent className="pt-4">
                    <FormItem>
                        <FormLabel>Receipt</FormLabel>
                        <div className="flex gap-2">
                             <Input 
                                id="receipt-upload" 
                                type="file" 
                                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                                className="hidden"
                            />
                            <label htmlFor="receipt-upload" className="flex-1">
                                <Button type="button" variant="outline" asChild className="w-full">
                                    <span>Select File...</span>
                                </Button>
                            </label>
                            <Button type="button" onClick={() => setShowCameraModal(true)}>
                                <Camera className="mr-2 h-4 w-4" />
                                Take Picture
                            </Button>
                        </div>
                        {receiptFile && <p className="text-sm text-muted-foreground mt-2">Selected: {receiptFile.name}</p>}
                        {initialData?.receiptUrl && !receiptFile && (
                            <a href={initialData.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline mt-2 block">View current receipt</a>
                        )}
                        <FormMessage />
                    </FormItem>
                </AccordionContent>
            </AccordionItem>
        </Accordion>

        <Dialog open={showCameraModal} onOpenChange={setShowCameraModal}>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>Take a Picture</DialogTitle>
                </DialogHeader>
                <CameraCapture onCapture={handlePhotoCaptured} />
            </DialogContent>
        </Dialog>

        <div className="flex justify-end gap-4">
          <Button type="submit" disabled={isUploading}>
            <Save className="mr-2 h-4 w-4" />
            {isUploading ? 'Saving...' : (initialData?.id ? 'Update Expense' : 'Save Expense')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
