'use client';

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useCollection } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Printer, Save, Plus, Trash2 } from 'lucide-react';
import { addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';


const poItemSchema = z.object({
    description: z.string().min(1, 'Description is required'),
    quantity: z.coerce.number().min(1, 'Quantity must be at least 1'),
    unitPrice: z.coerce.number().min(0.01, 'Unit price must be positive'),
    total: z.number(),
});

const formSchema = z.object({
    leadId: z.string().optional(),
    status: z.enum(['draft', 'submitted', 'approved', 'paid', 'void']).default('draft'),
    items: z.array(poItemSchema).min(1, 'At least one item is required'),
});

type PurchaseOrderFormValues = z.infer<typeof formSchema>;


interface PurchaseOrderFormProps {
  initialData?: Partial<PurchaseOrderFormValues> & { id?: string, poNumber?: string, createdAt?: string, totalAmount?: number };
  onSubmitSuccess: () => void;
}

export function PurchaseOrderForm({ initialData, onSubmitSuccess }: PurchaseOrderFormProps) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [poNumber, setPoNumber] = useState(initialData?.poNumber || '');
  const [poDate, setPoDate] = useState(initialData?.createdAt ? new Date(initialData.createdAt).toLocaleDateString() : '');

  const sellerLeadsCol = useMemo(() => firestore ? collection(firestore, 'sellerLeads') : null, [firestore]);
  const { data: sellerLeads } = useCollection(sellerLeadsCol);
  const buyersCol = useMemo(() => firestore ? collection(firestore, 'buyers') : null, [firestore]);
  const { data: buyers } = useCollection(buyersCol);

  const allLeads = useMemo(() => {
    const sellers = sellerLeads?.map(lead => ({ id: lead.id, name: `${lead.sellerFullName} (Seller)` })) || [];
    const buyerLeads = buyers?.map(lead => ({ id: lead.id, name: `${lead.name} (Buyer)` })) || [];
    return [...sellers, ...buyerLeads].sort((a, b) => a.name.localeCompare(b.name));
  }, [sellerLeads, buyers]);

  const form = useForm<PurchaseOrderFormValues>({
      resolver: zodResolver(formSchema),
      defaultValues: {
          leadId: initialData?.leadId || '',
          status: initialData?.status || 'draft',
          items: initialData?.items || [{ description: '', quantity: 1, unitPrice: 0, total: 0 }],
      }
  });

  const { fields, append, remove, update } = useFieldArray({
      control: form.control,
      name: 'items',
  });
  
  const watchedItems = form.watch('items');
  const totalAmount = useMemo(() => watchedItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0), [watchedItems]);

  useEffect(() => {
      if (!initialData) {
        const date = new Date();
        setPoDate(date.toLocaleDateString());
        setPoNumber(`PO-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${Math.floor(Math.random() * 1000)}`);
      }
  }, [initialData]);
  
  useEffect(() => {
    form.reset({
      leadId: initialData?.leadId || '',
      status: initialData?.status || 'draft',
      items: initialData?.items || [{ description: '', quantity: 1, unitPrice: 0, total: 0 }],
    });
    setPoNumber(initialData?.poNumber || poNumber);
    setPoDate(initialData?.createdAt ? new Date(initialData.createdAt).toLocaleDateString() : poDate);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialData, form.reset]);


  const handleItemChange = (index: number, field: keyof z.infer<typeof poItemSchema>, value: string | number) => {
    const currentItem = form.getValues(`items.${index}`);
    const updatedItem = { ...currentItem, [field]: value };
    
    if (field === 'quantity' || field === 'unitPrice') {
        const numValue = typeof value === 'string' ? parseFloat(value) : value;
        if (!isNaN(numValue)) {
            updatedItem[field as 'quantity' | 'unitPrice'] = numValue;
        }
    }

    updatedItem.total = updatedItem.quantity * updatedItem.unitPrice;
    update(index, updatedItem);
  };
  
  const handlePrint = () => {
    window.print();
  };

  async function onSave(values: PurchaseOrderFormValues) {
    if (!firestore) {
      toast({ variant: 'destructive', title: 'Error', description: 'Database not connected.' });
      return;
    }

    const poData = {
      ...values,
      poNumber,
      totalAmount,
      subtotal: totalAmount, // Assuming subtotal is same as total for now
      tax: 0,
      updatedAt: new Date().toISOString(),
    };

    const poCol = collection(firestore, 'purchaseOrders');

    if (initialData?.id) {
        const docRef = doc(poCol, initialData.id);
        setDocumentNonBlocking(docRef, poData, { merge: true });
        toast({ title: 'Purchase Order Updated!', description: `PO #${poNumber} has been updated.`});
    } else {
        addDocumentNonBlocking(poCol, {...poData, createdAt: new Date().toISOString() });
        toast({ title: 'Purchase Order Saved!', description: `PO #${poNumber} has been saved as a draft.`});
    }
    onSubmitSuccess();
  };

  return (
    <div id="po-print-section">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #po-print-section, #po-print-section * { visibility: visible; }
          #po-print-section { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>
      <Form {...form}>
      <form onSubmit={form.handleSubmit(onSave)}>
      <Card className="w-full mx-auto border-0 shadow-none">
        <CardHeader>
          <CardTitle className="text-2xl">Purchase Order</CardTitle>
          <CardDescription>
            Create and manage purchase orders for expenses.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="font-semibold text-muted-foreground">PO Number</p>
              <p>{poNumber}</p>
            </div>
            <div>
              <p className="font-semibold text-muted-foreground">Date</p>
              <p>{poDate}</p>
            </div>
            <div className="md:col-span-2">
              <p className="font-semibold text-muted-foreground">Total Amount</p>
              <p className="font-bold text-lg">{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(totalAmount)}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
                control={form.control}
                name="leadId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Associate with Lead/Deal (Optional)</FormLabel>
                     <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a lead..." />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            {allLeads.map(lead => (
                                <SelectItem key={lead.id} value={lead.id}>{lead.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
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
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="submitted">Submitted</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="paid">Paid</SelectItem>
                            <SelectItem value="void">Void</SelectItem>
                        </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
          </div>
          
          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-2/5">Item Description</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-[50px] no-print"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fields.map((item, index) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Input 
                        placeholder="Enter item description"
                        {...form.register(`items.${index}.description`)}
                      />
                    </TableCell>
                    <TableCell>
                      <Input 
                        type="number" 
                        {...form.register(`items.${index}.quantity`)}
                        className="w-20"
                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                      />
                    </TableCell>
                    <TableCell>
                      <Input 
                        type="number"
                        step="0.01"
                        {...form.register(`items.${index}.unitPrice`)}
                        className="w-24"
                         onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(watchedItems[index]?.total || 0)}
                    </TableCell>
                    <TableCell className="no-print">
                      <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex justify-start no-print">
            <Button type="button" variant="outline" onClick={() => append({ description: '', quantity: 1, unitPrice: 0, total: 0 })}>
                <Plus className="mr-2 h-4 w-4" />
                Add Item
            </Button>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2">
                <div className="flex justify-between font-semibold text-lg border-t pt-2">
                    <span>Total:</span>
                    <span>{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(totalAmount)}</span>
                </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-2 no-print">
            <Button type="button" variant="outline" onClick={handlePrint}>
                <Printer className="mr-2 h-4 w-4" />
                Print
            </Button>
            <Button type="submit">
                <Save className="mr-2 h-4 w-4" />
                {initialData?.id ? 'Update PO' : 'Save as Draft'}
            </Button>
        </CardFooter>
      </Card>
      </form>
      </Form>
    </div>
  );
}
