'use client';

import {Button} from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {Input} from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Checkbox} from '@/components/ui/checkbox';
import {useForm, useFieldArray} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {Bot, PlusCircle, Upload, X, FileSignature, Send, Loader2, FileText, Camera } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {Switch} from '@/components/ui/switch';
import {Textarea} from '@/components/ui/textarea';
import {useToast} from '@/hooks/use-toast';
import { useFirestore, useCollection, WithId, useUser } from '@/firebase';
import { collection, doc, query, where } from 'firebase/firestore';
import { addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import React, { useEffect, useState, useMemo } from 'react';
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { v4 as uuidv4 } from 'uuid';
import { Badge } from '@/components/ui/badge';
import { generateContract } from '@/ai/flows/generate-contract';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ExpenseForm } from '../expenses/expense-form';
import { CameraCapture } from '@/components/camera-capture';

const assessmentItemSchema = z.object({
  name: z.string(),
  needed: z.boolean().default(false),
  units: z.coerce.number().optional(),
  notes: z.string().optional(),
});

const assessmentItems = [
  {name: 'Kitchen - need appliances?'},
  {name: 'Kitchen - need cabinets?'},
  {name: 'Kitchen - need countertops?'},
  {name: 'Kitchen - need flooring?'},
  {name: 'Kitchen - need subfloor?'},
  {name: 'Bathroom - need tub/shower?'},
  {name: 'Bathroom - need vanity/sink?'},
  {name: 'Bathroom - need toilet?'},
  {name: 'Bathroom - need flooring?'},
  {name: 'Bathroom - need subfloor?'},
  {name: 'Bedroom - need flooring?'},
  {name: 'Bedroom - need subfloor?'},
  {name: 'Paint - Interior/Exterior?'},
  {name: 'Siding - Need Repair/Replacement?'},
  {name: 'Roof - Need Repair/Replacement?'},
  {name: 'Other'},
];

const formSchema = z.object({
  // Seller Profile
  sellerFullName: z.string().min(1, 'Full Name is required'),
  sellerPhone: z.string().min(1, 'Phone is required'),
  sellerEmail: z.string().email('Invalid email address').optional().or(z.literal('')),
  address: z.string().optional(),
  parkName: z.string().optional(),
  howDidYouFindUs: z.string().optional(),
  reasonForSelling: z.string().optional(),
  vacateDate: z.string().optional(),
  timeframe: z.enum(['7 Days', '30 days', '60 days+']),
  taxesOwing: z.string().optional(),
  rentalAgreementStatus: z.string().optional(),
  spaceRentOwing: z.string().optional(),
  liens: z.enum(['Yes', 'No']),
  lienAmount: z.coerce.number().optional(),
  status: z.enum(['new', 'contacted', 'assessment-scheduled', 'offer-made', 'accepted', 'rejected', 'closed', 'deal dead']).default('new'),

  // Unit Profile
  unitSize: z.enum(['Singlewide', 'Doublewide', 'Other']),
  vin: z.string().optional(),
  dimensions: z.string().optional(),
  year: z.coerce.number().optional(),
  make: z.string().optional(),
  bedrooms: z.coerce.number().min(0, 'Cannot be negative'),
  baths: z.coerce.number().min(0, 'Cannot be negative'),
  siding: z.string().optional(),
  roof: z.string().optional(),
  centralAir: z.boolean().default(false),
  windowAir: z.boolean().default(false),
  swampCooler: z.boolean().default(false),
  ceilingFans: z.boolean().default(false),
  appliancesIncluded: z.string().optional(),
  gasOrElectric: z.enum(['Gas', 'Electric']),
  groundSet: z.boolean().default(false),
  wallType: z.string().optional(),
  counterDefects: z.string().optional(),
  addOnRoom: z.boolean().default(false),
  condition: z.string().optional(),
  askingPrice: z.coerce.number().optional(),
  amountNeeded: z.coerce.number().optional(),
  settledSalesAmount: z.coerce.number().optional(),
  offerAppointment: z.string().optional(),
  photoUrls: z.array(z.string()).optional(),
  documentUrls: z.array(z.string()).optional(),

  // Damage Assessment
  assessments: z.array(assessmentItemSchema).optional(),

  // Contract
  contractStatus: z.enum(['Pending', 'Approved', 'Draft', 'Ready', 'Sent', 'Completed']).default('Pending'),
  contractText: z.string().optional(),
  buyerId: z.string().optional(),
  
  // New approval fields
  pdfUrl: z.string().optional(),
  approved: z.boolean().default(false),
  approvedBy: z.string().optional(),
  approvedAt: z.string().optional(),
});

type SellerLeadFormValues = z.infer<typeof formSchema>;

interface SellerLeadFormProps {
  initialData?: Partial<SellerLeadFormValues> & { id?: string };
  onSubmitSuccess: () => void;
}

type Expense = {
    type: 'personal_advance' | 'business_expense' | 'reimbursement';
    amount: number;
    description: string;
    date: string;
};

type ExpenseDocument = WithId<Expense>;

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};

const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
};

type ContractTemplate = {
  title: string;
  content: string;
};
type ContractTemplateDocument = WithId<ContractTemplate>;


export function SellerLeadForm({ initialData, onSubmitSuccess }: SellerLeadFormProps) {
  const {toast} = useToast();
  const firestore = useFirestore();
  const { user } = useUser();
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [documentFiles, setDocumentFiles] = useState<File[]>([]);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);


  const buyersCol = useMemo(() => firestore ? collection(firestore, 'buyers') : null, [firestore]);
  const { data: buyers } = useCollection(buyersCol);

  const expensesQuery = useMemo(
    () => (firestore && initialData?.id) ? query(collection(firestore, 'expenses'), where('dealId', '==', initialData.id)) : null,
    [firestore, initialData?.id]
  );
  const { data: expenses, isLoading: isLoadingExpenses } = useCollection<ExpenseDocument>(expensesQuery);

  const templatesCol = useMemo(() => firestore ? collection(firestore, 'contract_templates') : null, [firestore]);
  const { data: contractTemplates } = useCollection<ContractTemplateDocument>(templatesCol);


  const form = useForm<SellerLeadFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData || {
      timeframe: '30 days',
      liens: 'No',
      unitSize: 'Singlewide',
      gasOrElectric: 'Gas',
      centralAir: false,
      windowAir: false,
      swampCooler: false,
      ceilingFans: false,
      groundSet: false,
      addOnRoom: false,
      photoUrls: [],
      documentUrls: [],
      status: 'new',
      assessments: assessmentItems.map(item => ({
        name: item.name,
        needed: false,
        units: 0,
        notes: '',
      })),
      contractStatus: 'Pending',
      contractText: '',
      approved: false,
      approvedBy: '',
      approvedAt: undefined,
      pdfUrl: '',
    },
  });

  useEffect(() => {
    if (initialData) {
      form.reset(initialData);
    }
  }, [initialData, form]);

  const {fields} = useFieldArray({
    control: form.control,
    name: 'assessments',
  });

  const uploadFiles = async (files: File[], path: string): Promise<string[]> => {
    const storage = getStorage();
    const uploadPromises = files.map(file => {
      const fileId = uuidv4();
      const storageRef = ref(storage, `${path}/${fileId}-${file.name}`);
      return uploadBytes(storageRef, file).then(snapshot => getDownloadURL(snapshot.ref));
    });
    return Promise.all(uploadPromises);
  };

  async function onSubmit(values: SellerLeadFormValues) {
    if (!firestore) {
        toast({
            variant: "destructive",
            title: "Error",
            description: "Could not connect to the database. Please try again later."
        })
        return;
    }
    
    setIsUploading(true);

    try {
      const newPhotoUrls = photoFiles.length > 0 ? await uploadFiles(photoFiles, `sellerLeads/${initialData?.id || 'new'}/photos`) : [];
      const newDocumentUrls = documentFiles.length > 0 ? await uploadFiles(documentFiles, `sellerLeads/${initialData?.id || 'new'}/documents`) : [];

      const finalValues = {
        ...values,
        photoUrls: [...(initialData?.photoUrls || []), ...newPhotoUrls],
        documentUrls: [...(initialData?.documentUrls || []), ...newDocumentUrls],
      };

      const sellerLeadsCol = collection(firestore, 'sellerLeads');
      
      if (initialData?.id) {
        const docRef = doc(sellerLeadsCol, initialData.id);
        const updatedData = { ...finalValues, updatedAt: new Date().toISOString() };
        setDocumentNonBlocking(docRef, updatedData, { merge: true });
        toast({ title: 'Success!', description: 'Seller Lead Updated Successfully!' });
      } else {
        const finalLeadData = { ...finalValues, createdAt: new Date().toISOString() };
        addDocumentNonBlocking(sellerLeadsCol, finalLeadData);
        toast({ title: 'Success!', description: 'Seller Lead Created Successfully!' });
      }
      
      onSubmitSuccess();

    } catch (error) {
      console.error("Upload or save error:", error)
      toast({ variant: 'destructive', title: "Upload Failed", description: "Could not upload files. Please try again."})
    } finally {
      setIsUploading(false);
    }
  }

  const handleGenerateContract = async () => {
    const values = form.getValues();
    const selectedBuyer = buyers?.find(b => b.id === values.buyerId);
    const buyerName = selectedBuyer?.name || '__________________________';


    if (!values.sellerFullName || !values.address || !values.askingPrice) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Please fill out Seller Name, Address, and Asking Price before generating a contract.',
      });
      return;
    }

    setIsGenerating(true);
    try {
      const result = await generateContract({
        sellerName: values.sellerFullName,
        buyerName: buyerName,
        propertyAddress: values.address,
        parkName: values.parkName,
        year: values.year,
        make: values.make,
        vin: values.vin,
        purchasePrice: values.askingPrice,
        closingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
      });

      if (result.contractText) {
        form.setValue('contractText', result.contractText);
        form.setValue('contractStatus', 'Ready');
        toast({ title: 'Contract Generated', description: 'The contract is ready for review.' });
      }
    } catch (error) {
      console.error('Contract generation error:', error);
      toast({ variant: 'destructive', title: 'Generation Failed', description: 'Could not generate the contract.' });
    } finally {
      setIsGenerating(false);
    }
  };
  
  const handleSendToDocuSign = async () => {
    setIsSending(true);
    // Simulate API call to DocuSign
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // On success
    const docusignEnvelopeId = `sim_${uuidv4()}`;
    form.setValue('contractStatus', 'Sent');
    
    // Also save this update to Firestore
     if (initialData?.id && firestore) {
      const docRef = doc(firestore, 'sellerLeads', initialData.id);
      setDocumentNonBlocking(docRef, { contractStatus: 'Sent', docusignEnvelopeId }, { merge: true });
    }
    
    setIsSending(false);
    toast({ title: 'Contract Sent!', description: `Successfully sent to DocuSign. Envelope ID: ${docusignEnvelopeId}` });
  };
  
  const handleApproval = async () => {
    if (!initialData?.id || !user || !firestore) {
        toast({ variant: 'destructive', title: 'Error', description: 'Cannot approve without lead/user context.' });
        return;
    }
    
    setIsApproving(true);
    const updates = {
      approved: true,
      approvedBy: user.uid,
      approvedAt: new Date().toISOString(),
      contractStatus: 'Approved' as const,
    };

    const leadDocRef = doc(firestore, 'sellerLeads', initialData.id);
    await setDocumentNonBlocking(leadDocRef, updates, { merge: true });

    form.setValue('approved', true);
    form.setValue('contractStatus', 'Approved');
    form.setValue('approvedBy', user.uid);
    form.setValue('approvedAt', updates.approvedAt);


    toast({
        title: 'Contract Approved!',
        description: 'The contract is now ready to be sent for signature. The Zapier workflow to DocuSign has been triggered.'
    });
    setIsApproving(false);
  };

  const getStatusBadgeVariant = (status: string | undefined) => {
    switch (status) {
      case 'Ready':
      case 'Approved':
      case 'Sent':
      case 'Completed': return 'default';
      default: return 'secondary';
    }
  };

  const handlePhotoCaptured = (photo: File) => {
    setPhotoFiles(prev => [...prev, photo]);
    setShowCameraModal(false);
  };


  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
       <Tabs defaultValue="lead-details">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="lead-details">Lead Details</TabsTrigger>
          <TabsTrigger value="unit-profile">Unit Profile</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
          <TabsTrigger value="documents">Documents & Contract</TabsTrigger>
        </TabsList>
        <TabsContent value="lead-details">
            {/* Seller Profile */}
            <Card>
            <CardHeader>
                <CardTitle>Seller Profile</CardTitle>
                <CardDescription>
                Details about the person selling the unit.
                </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <FormField
                control={form.control}
                name="sellerFullName"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Seller Full Name</FormLabel>
                    <FormControl>
                        <Input placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="sellerPhone"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                        <Input placeholder="(555) 987-6543" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="sellerEmail"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                        <Input
                        type="email"
                        placeholder="john.doe@example.com"
                        {...field}
                        />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                        <Input placeholder="Street address" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="parkName"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Park Name</FormLabel>
                    <FormControl>
                        <Input placeholder="e.g. Sunnyvale Estates" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="howDidYouFindUs"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>How'd you find us?</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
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
                name="reasonForSelling"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Reason for Selling</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a reason" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="Moving">Moving</SelectItem>
                        <SelectItem value="Upgrading">Upgrading</SelectItem>
                        <SelectItem value="Downsizing">Downsizing</SelectItem>
                        <SelectItem value="Financial Reasons">Financial Reasons</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="vacateDate"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Vacate Date</FormLabel>
                    <FormControl>
                        <Input type="date" {...field} value={field.value ?? ''}/>
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="timeframe"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Timeframe</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select timeframe" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="7 Days">7 Days</SelectItem>
                        <SelectItem value="30 days">30 days</SelectItem>
                        <SelectItem value="60 days+">60 days+</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="taxesOwing"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Taxes Owing?</FormLabel>
                    <FormControl>
                        <Input placeholder="Amount or status" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="rentalAgreementStatus"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Rental Agreement Status</FormLabel>
                    <FormControl>
                        <Input
                        placeholder="e.g. Active, Month-to-month"
                        {...field}
                        />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="spaceRentOwing"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Space Rent Owing?</FormLabel>
                    <FormControl>
                        <Input placeholder="Amount or 'None'" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="liens"
                render={({field}) => (
                    <FormItem className="space-y-3">
                    <FormLabel>Liens?</FormLabel>
                    <FormControl>
                        <RadioGroup
                        onValueChange={field.onChange}
                        value={field.value}
                        className="flex space-x-4"
                        >
                        <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                            <RadioGroupItem value="Yes" />
                            </FormControl>
                            <FormLabel className="font-normal">Yes</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                            <RadioGroupItem value="No" />
                            </FormControl>
                            <FormLabel className="font-normal">No</FormLabel>
                        </FormItem>
                        </RadioGroup>
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                {form.watch('liens') === 'Yes' && (
                <FormField
                    control={form.control}
                    name="lienAmount"
                    render={({field}) => (
                    <FormItem>
                        <FormLabel>Lien Amount</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="5000" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                )}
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
                        <SelectItem value="new">New</SelectItem>
                        <SelectItem value="contacted">Contacted</SelectItem>
                        <SelectItem value="assessment-scheduled">Assessment Scheduled</SelectItem>
                        <SelectItem value="offer-made">Offer Made</SelectItem>
                        <SelectItem value="accepted">Accepted</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                        <SelectItem value="deal dead">Deal Dead</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />
                {form.watch('status') === 'closed' && (
                <FormField
                    control={form.control}
                    name="settledSalesAmount"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>Settled Sales Amount</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="e.g., 72500" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                )}
            </CardContent>
            </Card>
        </TabsContent>
        <TabsContent value="unit-profile">
            {/* Unit Profile */}
            <Card>
            <CardHeader>
                <CardTitle>Unit Profile</CardTitle>
                <CardDescription>
                Specifications and condition of the mobile home unit.
                </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <FormField
                control={form.control}
                name="unitSize"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Size</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select size" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="Singlewide">Singlewide</SelectItem>
                        <SelectItem value="Doublewide">Doublewide</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="vin"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>VIN #</FormLabel>
                    <FormControl>
                        <Input
                        placeholder="Vehicle Identification Number"
                        {...field}
                        />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="dimensions"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Dimensions</FormLabel>
                    <FormControl>
                        <Input placeholder="e.g. 60x12" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="year"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Year</FormLabel>
                    <FormControl>
                        <Input type="number" placeholder="1998" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="make"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Make</FormLabel>
                    <FormControl>
                        <Input placeholder="Champion, Clayton, etc." {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <div className="grid grid-cols-2 gap-4">
                <FormField
                    control={form.control}
                    name="bedrooms"
                    render={({field}) => (
                    <FormItem>
                        <FormLabel>Bedrooms</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="3" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="baths"
                    render={({field}) => (
                    <FormItem>
                        <FormLabel>Baths</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="2" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                </div>
                <FormField
                control={form.control}
                name="siding"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Siding</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select siding type" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="Vinyl">Vinyl</SelectItem>
                        <SelectItem value="Metal">Metal</SelectItem>
                        <SelectItem value="Wood">Wood</SelectItem>
                        <SelectItem value="Composite">Composite</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="roof"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Roof</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select roof type" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="Shingle">Shingle</SelectItem>
                        <SelectItem value="Metal">Metal</SelectItem>
                        <SelectItem value="TPO">TPO</SelectItem>
                        <SelectItem value="EPDM">EPDM</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4 items-center">
                <FormField
                    control={form.control}
                    name="centralAir"
                    render={({field}) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                        <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                        <FormLabel>Central Air</FormLabel>
                        </div>
                    </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="windowAir"
                    render={({field}) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                        <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                        <FormLabel>Window Air</FormLabel>
                        </div>
                    </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="swampCooler"
                    render={({field}) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                        <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                        <FormLabel>Swamp Cooler</FormLabel>
                        </div>
                    </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="ceilingFans"
                    render={({field}) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                        <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                        <FormLabel>Ceiling Fans</FormLabel>
                        </div>
                    </FormItem>
                    )}
                />
                </div>

                <FormField
                control={form.control}
                name="appliancesIncluded"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Appliances Included</FormLabel>
                    <FormControl>
                        <Input placeholder="Fridge, Stove, etc." {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <FormField
                control={form.control}
                name="gasOrElectric"
                render={({field}) => (
                    <FormItem className="space-y-3">
                    <FormLabel>Gas or Electric</FormLabel>
                    <FormControl>
                        <RadioGroup
                        onValueChange={field.onChange}
                        value={field.value}
                        className="flex space-x-4"
                        >
                        <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                            <RadioGroupItem value="Gas" />
                            </FormControl>
                            <FormLabel className="font-normal">Gas</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                            <RadioGroupItem value="Electric" />
                            </FormControl>
                            <FormLabel className="font-normal">Electric</FormLabel>
                        </FormItem>
                        </RadioGroup>
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <div className="lg:col-span-3 grid grid-cols-2 gap-4 items-center">
                <FormField
                    control={form.control}
                    name="groundSet"
                    render={({field}) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                        <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                        <FormLabel>Ground Set</FormLabel>
                        </div>
                    </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="addOnRoom"
                    render={({field}) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                        <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                        <FormLabel>Add-on Room</FormLabel>
                        </div>
                    </FormItem>
                    )}
                />
                </div>

                <FormField
                control={form.control}
                name="wallType"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Wall Type</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select wall type" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="Drywall">Drywall</SelectItem>
                        <SelectItem value="VOG">VOG (Vinyl on Gypsum)</SelectItem>
                        <SelectItem value="Paneling">Paneling</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <FormField
                control={form.control}
                name="counterDefects"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Counter Defects</FormLabel>
                    <FormControl>
                        <Input placeholder="e.g. Stains, chips" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <FormField
                control={form.control}
                name="condition"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Condition</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select condition" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        <SelectItem value="Excellent">Excellent</SelectItem>
                        <SelectItem value="Good">Good</SelectItem>
                        <SelectItem value="Fair">Fair</SelectItem>
                        <SelectItem value="Poor">Poor</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <FormField
                control={form.control}
                name="askingPrice"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Asking Price</FormLabel>
                    <FormControl>
                        <Input type="number" placeholder="50000" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="amountNeeded"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Amount Needed</FormLabel>
                    <FormControl>
                        <Input type="number" placeholder="45000" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="offerAppointment"
                render={({field}) => (
                    <FormItem>
                    <FormLabel>Offer Appointment</FormLabel>
                    <FormControl>
                        <Input type="datetime-local" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
            </CardContent>
            </Card>
        </TabsContent>
         <TabsContent value="expenses">
            <Card>
                <CardHeader className='flex-row items-center justify-between'>
                    <div className='space-y-1.5'>
                        <CardTitle>Expense Report</CardTitle>
                        <CardDescription>
                            Expenses associated with this seller lead.
                        </CardDescription>
                    </div>
                    <Button type="button" onClick={() => setShowExpenseModal(true)}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Log New Expense
                    </Button>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead>Amount</TableHead>
                                <TableHead>Type</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoadingExpenses ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center">
                                        Loading expenses...
                                    </TableCell>
                                </TableRow>
                            ) : expenses?.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center">
                                        No expenses logged for this lead yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                expenses?.map((expense) => (
                                    <TableRow key={expense.id}>
                                        <TableCell>{formatDate(expense.date)}</TableCell>
                                        <TableCell className="font-medium">{expense.description}</TableCell>
                                        <TableCell>{formatCurrency(expense.amount)}</TableCell>
                                        <TableCell>
                                            <Badge variant="secondary" className="capitalize">
                                                {(expense as any).category?.replace('_', ' ')}
                                            </Badge>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                     {expenses && expenses.length > 0 && (
                        <TableRow className="font-bold">
                            <TableCell colSpan={2}>Total Expenses</TableCell>
                            <TableCell>{formatCurrency(expenses.reduce((acc, exp) => acc + exp.amount, 0))}</TableCell>
                            <TableCell></TableCell>
                        </TableRow>
                    )}
                </CardContent>
            </Card>
             <Dialog open={showExpenseModal} onOpenChange={setShowExpenseModal}>
                <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Log New Expense for {initialData?.sellerFullName}</DialogTitle>
                </DialogHeader>
                <div className="py-4 max-h-[70vh] overflow-y-auto">
                    <ExpenseForm 
                        initialData={{ dealId: initialData?.id }} 
                        onSubmitSuccess={() => setShowExpenseModal(false)} 
                    />
                </div>
                </DialogContent>
            </Dialog>
        </TabsContent>
        <TabsContent value="documents">
             <div className='space-y-8'>
                {/* File Uploads */}
                <Card>
                    <CardHeader>
                        <CardTitle>File Uploads</CardTitle>
                        <CardDescription>Upload relevant documents and photos for the lead.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                        <FormLabel>Documents</FormLabel>
                        <div className="mt-2 flex items-center gap-2">
                            <Input 
                            id="document-upload"
                            type="file" 
                            multiple 
                            onChange={(e) => setDocumentFiles(Array.from(e.target.files || []))}
                            className="hidden"
                            />
                            <label htmlFor="document-upload" className="w-full">
                            <Button type="button" asChild>
                                <span><Upload className="mr-2 h-4 w-4"/> Select Documents</span>
                            </Button>
                            </label>
                        </div>
                        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                            {documentFiles.map((file, i) => (
                                <div key={i} className="relative group aspect-square border rounded-md">
                                    <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                                        <FileText className="h-8 w-8" />
                                        <span className="text-xs text-center p-1 truncate w-full">{file.name}</span>
                                    </div>
                                    <Button 
                                        type="button" 
                                        variant="destructive" 
                                        size="icon" 
                                        className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100"
                                        onClick={() => setDocumentFiles(files => files.filter(f => f !== file))}
                                    >
                                        <X className="h-4 w-4"/>
                                    </Button>
                                </div>
                            ))}
                        </div>
                        </div>
                        <div>
                            <FormLabel>Photos</FormLabel>
                            <div className="mt-2 flex items-center gap-2">
                                <Input 
                                id="photo-upload"
                                type="file" 
                                multiple
                                accept="image/*"
                                onChange={(e) => setPhotoFiles(Array.from(e.target.files || []))}
                                className="hidden"
                                />
                                <label htmlFor="photo-upload" className="flex-1">
                                    <Button type="button" asChild className="w-full">
                                        <span><Upload className="mr-2 h-4 w-4"/> Select Photos</span>
                                    </Button>
                                </label>
                                <Button type="button" variant="outline" onClick={() => setShowCameraModal(true)}>
                                    <Camera className="mr-2 h-4 w-4"/> Take Picture
                                </Button>
                            </div>
                            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                {photoFiles.map((file, i) => (
                                    <div key={i} className="relative group aspect-square">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img 
                                            src={URL.createObjectURL(file)} 
                                            alt={`preview ${i}`} 
                                            className="w-full h-full object-cover rounded-md"
                                        />
                                        <Button 
                                            type="button" 
                                            variant="destructive" 
                                            size="icon" 
                                            className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100"
                                            onClick={() => setPhotoFiles(files => files.filter(f => f !== file))}
                                        >
                                            <X className="h-4 w-4"/>
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>
                
                {/* Contract Generation */}
                {initialData?.id ? (
                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div className='space-y-1.5'>
                                <CardTitle>Contract Workflow</CardTitle>
                                <CardDescription>
                                    Generate, approve, and send the purchase agreement for this lead.
                                </CardDescription>
                            </div>
                             <Badge variant={getStatusBadgeVariant(form.watch('contractStatus'))}>
                                Status: {form.watch('contractStatus')}
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="p-4 border rounded-md">
                           <h3 className="font-semibold mb-4">Contract Content</h3>
                            <FormField
                                control={form.control}
                                name="contractText"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormControl>
                                        <Textarea
                                        placeholder="Contract text will appear here after generation..."
                                        className="min-h-[250px] font-mono text-xs"
                                        {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                             <div className="flex justify-end gap-2 mt-4">
                                <Button type="button" variant="outline" onClick={handleGenerateContract} disabled={isGenerating}>
                                    {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bot className="mr-2 h-4 w-4" />}
                                    {isGenerating ? 'Generating...' : 'Generate with AI'}
                                </Button>
                             </div>
                        </div>

                         {form.watch('contractStatus') === 'Ready' && (
                            <div className="p-4 border rounded-md bg-amber-50 border-amber-200">
                                <h3 className="font-semibold mb-2">Ready for Approval</h3>
                                <p className="text-sm text-muted-foreground mb-4">The contract has been generated and is ready for an admin to approve. Once approved, the Zapier workflow will trigger to send the contract via DocuSign.</p>
                                <Button type="button" onClick={handleApproval} disabled={isApproving}>
                                    {isApproving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSignature className="mr-2 h-4 w-4" />}
                                    {isApproving ? 'Approving...' : 'Approve & Trigger Send'}
                                </Button>
                            </div>
                        )}
                        {form.watch('approved') && (
                             <p className="text-sm text-green-600 font-medium p-4 border border-green-200 bg-green-50 rounded-md">
                                Contract approved on {formatDate(form.watch('approvedAt'))}. Zapier workflow to send via DocuSign has been triggered.
                            </p>
                        )}
                    </CardContent>
                </Card>
                ) : (
                    <Card>
                        <CardHeader>
                             <CardTitle>Contract Workflow</CardTitle>
                        </CardHeader>
                        <CardContent>
                             <div className="p-4 border border-dashed rounded-md text-center text-muted-foreground">
                                <p>The contract workflow will be available after the lead has been created.</p>
                                <p className='text-xs'>Save the lead to enable contract generation and approval.</p>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </TabsContent>
       </Tabs>

        {/* Camera Modal */}
        <Dialog open={showCameraModal} onOpenChange={setShowCameraModal}>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>Take a Picture</DialogTitle>
                </DialogHeader>
                <CameraCapture onCapture={handlePhotoCaptured} />
            </DialogContent>
        </Dialog>


        {/* Damage Assessment */}
        <Accordion type="single" collapsible className="w-full">
          <AccordionItem value="damage-assessment">
            <Card>
              <CardHeader>
                <AccordionTrigger>
                  <div className="flex w-full justify-between items-center">
                    <div>
                      <CardTitle>Damage Assessment</CardTitle>
                      <CardDescription className="text-left pt-2">
                        Optionally, add details about required repairs.
                      </CardDescription>
                    </div>
                  </div>
                </AccordionTrigger>
              </CardHeader>
              <AccordionContent>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[250px]">Item</TableHead>
                          <TableHead className="w-[100px] text-center">
                            Needed?
                          </TableHead>
                          <TableHead className="w-[120px]"># Units</TableHead>
                          <TableHead>Notes</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {fields.map((field, index) => (
                          <TableRow key={field.id}>
                            <TableCell className="font-medium">
                              {field.name}
                            </TableCell>
                            <TableCell>
                              <FormField
                                control={form.control}
                                name={`assessments.${index}.needed`}
                                render={({field}) => (
                                  <FormItem className="flex justify-center">
                                    <FormControl>
                                      <Switch
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            </TableCell>
                            <TableCell>
                              <FormField
                                control={form.control}
                                name={`assessments.${index}.units`}
                                render={({field}) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        type="number"
                                        disabled={!form.watch(`assessments.${index}.needed`)}
                                        {...field}
                                        value={field.value ?? ''}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            </TableCell>
                            <TableCell>
                              <FormField
                                control={form.control}
                                name={`assessments.${index}.notes`}
                                render={({field}) => (
                                  <FormItem>
                                    <FormControl>
                                      <Textarea
                                        disabled={!form.watch(`assessments.${index}.needed`)}
                                        {...field}
                                        value={field.value ?? ''}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </AccordionContent>
            </Card>
          </AccordionItem>
        </Accordion>

        {/* Auto-Generated Valuation */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bot className="h-6 w-6 text-primary" />
              <CardTitle>Auto-Generated Valuation</CardTitle>
            </div>
            <CardDescription>
              AI-powered estimation based on provided details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-24 items-center justify-center rounded-md border border-dashed text-center">
              <p className="text-muted-foreground">
                Valuation pending algorithm configuration.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={isUploading}>
            <PlusCircle className="mr-2 h-4 w-4" />
            {isUploading ? 'Saving...' : (initialData?.id ? 'Update Lead' : 'Create Lead')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
