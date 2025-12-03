'use client';

import { useState, useMemo } from 'react';
import { collection, doc, query, where, orderBy, writeBatch } from 'firebase/firestore';
import Link from 'next/link';
import {
  useFirestore,
  useCollection,
  WithId,
} from '@/firebase';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { SellerLeadForm } from './seller-lead-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Trash2, Edit, Eye, PlusCircle, FileText, Image as ImageIcon, Download, Send, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { generateContract } from '@/ai/flows/generate-contract';
import { v4 as uuidv4 } from 'uuid';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { parse } from 'date-fns';

type SellerLead = {
  sellerFullName: string;
  address: string;
  parkName: string;
  sellerPhone: string;
  sellerEmail?: string;
  year?: number;
  make?: string;
  vin?: string;
  bedrooms?: number;
  baths?: number;
  askingPrice?: number;
  settledSalesAmount?: number;
  status: 'new' | 'contacted' | 'assessment-scheduled' | 'offer-made' | 'accepted' | 'rejected' | 'closed' | 'deal dead';
  createdAt: string;
  photoUrls?: string[];
  documentUrls?: string[];
  contractText?: string;
  contractStatus?: 'Pending' | 'Approved' | 'Draft' | 'Ready' | 'Sent' | 'Completed';
  buyerId?: string;
  pdfUrl?: string;
  approved?: boolean;
  approvedBy?: string;
  approvedAt?: string;
};

type SellerLeadDocument = WithId<SellerLead>;

type Buyer = {
  name: string;
  email?: string;
  phone: string;
  location: string;
  homeType: 'singlewide' | 'doublewide' | 'any';
  priceRange: string;
  windZone: 'I' | 'II' | 'III';
  status: 'new' | 'contacted' | 'pre-approved' | 'touring' | 'offer-made' | 'under-contract' | 'closed' | 'inactive';
};
type BuyerDocument = WithId<Buyer>;


const statusOptions = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'assessment-scheduled', label: 'Assessment Scheduled' },
  { value: 'offer-made', label: 'Offer Made' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'closed', label: 'Closed' },
  { value: 'deal dead', label: 'Deal Dead' },
];

export function SellerLeadsDirectory() {
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [filterStatus, setFilterStatus] = useState('all');
  const [showFormModal, setShowFormModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedLead, setSelectedLead] = useState<SellerLeadDocument | null>(null);
  
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [showCloseDealModal, setShowCloseDealModal] = useState(false);
  const [closingInfo, setClosingInfo] = useState({ settledAmount: '', buyerId: '' });

  const [offerPrice, setOfferPrice] = useState<number | string>('');
  const [isGenerating, setIsGenerating] = useState(false);

  const sellerLeadsQuery = useMemo(() => {
    if (!firestore) return null;
    const baseCollection = collection(firestore, 'sellerLeads');
    if (filterStatus === 'all') {
      return query(baseCollection, orderBy('createdAt', 'desc'));
    }
    return query(baseCollection, where('status', '==', filterStatus), orderBy('createdAt', 'desc'));
  }, [firestore, filterStatus]);
  
  const { data: leads, isLoading } = useCollection<SellerLeadDocument>(sellerLeadsQuery);

  const buyersQuery = useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'buyers'), where('status', '!=', 'inactive'));
  }, [firestore]);
  const { data: buyers } = useCollection<BuyerDocument>(buyersQuery);
  
  const isBuyerProfileComplete = (buyerId: string) => {
    if (!buyerId || !buyers) return false;
    const buyer = buyers.find(b => b.id === buyerId);
    if (!buyer) return false;
    // Add more checks for mandatory fields if needed
    return buyer.name && buyer.phone && buyer.location && buyer.priceRange;
  };

  const handleNewLeadClick = () => {
    setSelectedLead(null);
    setShowFormModal(true);
  };

  const handleEditClick = (lead: SellerLeadDocument) => {
    setSelectedLead(lead);
    setShowFormModal(true);
  };
  
  const handleViewClick = (lead: SellerLeadDocument) => {
    setSelectedLead(lead);
    setShowViewModal(true);
  };

  const handleDeleteClick = (lead: SellerLeadDocument) => {
    setSelectedLead(lead);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (selectedLead && firestore) {
      const docRef = doc(firestore, 'sellerLeads', selectedLead.id);
      deleteDocumentNonBlocking(docRef);
      setShowDeleteConfirm(false);
      setSelectedLead(null);
    }
  };

  const handleStatusUpdate = (lead: SellerLeadDocument, newStatus: string) => {
    if (!firestore) return;
    const docRef = doc(firestore, 'sellerLeads', lead.id);

    if (newStatus === 'closed') {
        setSelectedLead(lead);
        setClosingInfo({ settledAmount: lead.settledSalesAmount?.toString() || '', buyerId: lead.buyerId || '' });
        setShowCloseDealModal(true);
    } else {
        updateDocumentNonBlocking(docRef, { status: newStatus, updatedAt: new Date().toISOString() });
    }
  };

  const handleCloseDeal = async () => {
    if (!selectedLead || !closingInfo.settledAmount || !closingInfo.buyerId || !firestore) {
        toast({
            variant: "destructive",
            title: "Missing Information",
            description: "Please provide both a settled amount and select a buyer."
        });
        return;
    }

    if (!isBuyerProfileComplete(closingInfo.buyerId)) {
        toast({
            variant: "destructive",
            title: "Incomplete Buyer Profile",
            description: "The selected buyer's profile is missing required information. Please update it before closing the deal."
        });
        return;
    }
    
    setIsGenerating(true); // Reuse for processing spinner

    const leadDocRef = doc(firestore, 'sellerLeads', selectedLead.id);
    const updates = {
      status: 'closed',
      settledSalesAmount: parseFloat(closingInfo.settledAmount),
      buyerId: closingInfo.buyerId,
      updatedAt: new Date().toISOString()
    };
    
    // For now, we will just update the status and financial info.
    // The full document generation flow can be added here later.
    await updateDocumentNonBlocking(leadDocRef, updates);

    toast({
        title: "Deal Closed!",
        description: `${selectedLead.sellerFullName}'s deal has been marked as closed and financials updated.`
    });

    setIsGenerating(false);
    setShowCloseDealModal(false);
    setSelectedLead(null);
  };
  
  const onFormSubmitSuccess = () => {
    setShowFormModal(false);
    setSelectedLead(null);
  };

  const handleMakeOfferClick = (lead: SellerLeadDocument) => {
    setSelectedLead(lead);
    setOfferPrice(lead.askingPrice || '');
    setShowOfferModal(true);
  };

  const handleGenerateAndSendOffer = async () => {
    if (!selectedLead || !offerPrice || !firestore) return;

    setIsGenerating(true);
    try {
      const contractResult = await generateContract({
        sellerName: selectedLead.sellerFullName,
        buyerName: "Our Company", // Replace with actual buyer name if available
        propertyAddress: selectedLead.address,
        parkName: selectedLead.parkName,
        year: selectedLead.year,
        make: selectedLead.make,
        vin: selectedLead.vin,
        purchasePrice: Number(offerPrice),
        closingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
      });

      if (!contractResult.contractText) {
        throw new Error("AI failed to generate contract text.");
      }

      // Simulate DocuSign sending
      const docusignEnvelopeId = `sim_${uuidv4()}`;

      const leadDocRef = doc(firestore, 'sellerLeads', selectedLead.id);
      await updateDocumentNonBlocking(leadDocRef, {
        contractText: contractResult.contractText,
        askingPrice: Number(offerPrice), // Update asking price to offer price
        docusignEnvelopeId: docusignEnvelopeId,
        contractStatus: 'Sent',
        status: 'offer-made' // IMPORTANT: Update status to 'offer-made'
      });
      
      toast({
        title: 'Offer Sent!',
        description: `Contract generated and sent for ${selectedLead.sellerFullName}.`,
      });
      
      setShowOfferModal(false);
      setSelectedLead(null);
      setOfferPrice('');

    } catch (error) {
        console.error("Offer generation error:", error);
        toast({
            variant: "destructive",
            title: "Offer Failed",
            description: "Could not generate or send the offer contract.",
        });
    } finally {
        setIsGenerating(false);
    }
  };
  
    const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) {
             // Try parsing with date-fns for formats like 'MM/dd/yyyy'
            const parsedDate = parse(dateString, 'P', new Date());
            if(!isNaN(parsedDate.getTime())) return parsedDate.toLocaleDateString();
            return 'Invalid Date';
        }
        return date.toLocaleDateString();
    } catch {
        return 'Invalid Date';
    }
  };
  
  const formatCurrency = (amount: number | undefined) => {
    if (amount === undefined || amount === null) return 'N/A';
    return `$${amount.toLocaleString()}`;
  };

  const getContractStatusBadgeVariant = (status: string | undefined) => {
    switch (status) {
        case 'Approved': return 'default';
        case 'Sent': return 'default';
        case 'Completed': return 'default';
        case 'Ready': return 'default';
        default: return 'secondary';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Seller Leads Directory</h1>
        <div className="flex gap-2">
          <Button onClick={handleNewLeadClick}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Create New Lead
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
            <div className="flex flex-col md:flex-row items-center gap-4">
                <Select
                    value={filterStatus}
                    onValueChange={setFilterStatus}
                >
                    <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    {statusOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                    </SelectContent>
                </Select>
            </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Seller Name</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Asking</TableHead>
                  <TableHead>Lead Status</TableHead>
                  <TableHead>Contract Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                        <TableCell><Skeleton className="h-9 w-40" /></TableCell>
                        <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : (leads || []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      No leads found. Create your first seller lead!
                    </TableCell>
                  </TableRow>
                ) : (
                  (leads || []).map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">{lead.sellerFullName}</TableCell>
                      <TableCell>{lead.address}{lead.parkName && `, ${lead.parkName}`}</TableCell>
                      <TableCell>{lead.sellerPhone}</TableCell>
                      <TableCell>{formatCurrency(lead.askingPrice)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                           <Select value={lead.status || 'new'} onValueChange={(newStatus) => handleStatusUpdate(lead, newStatus)}>
                              <SelectTrigger className='w-40'>
                                  <SelectValue placeholder="Set status"/>
                              </SelectTrigger>
                              <SelectContent>
                                  {statusOptions.map(opt => (
                                      <SelectItem key={opt.value} value={opt.value}>
                                          <Badge variant={lead.status === 'closed' || lead.status === 'accepted' ? 'default' : 'secondary'} className='mr-2 capitalize'>{opt.label}</Badge>
                                      </SelectItem>
                                  ))}
                              </SelectContent>
                          </Select>
                          {lead.status === 'assessment-scheduled' && (
                             <Button size="sm" onClick={() => handleMakeOfferClick(lead)}>
                               <Send className="mr-2 h-4 w-4" />
                               Make Offer
                             </Button>
                          )}
                         </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getContractStatusBadgeVariant(lead.contractStatus)}>{lead.contractStatus || 'N/A'}</Badge>
                      </TableCell>
                      <TableCell>{formatDate(lead.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewClick(lead)}>
                              <Eye className="mr-2 h-4 w-4" /> View
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleEditClick(lead)}>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDeleteClick(lead)} className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      
      {/* Create/Edit Modal */}
      <Dialog open={showFormModal} onOpenChange={setShowFormModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedLead ? 'Edit Lead' : 'Create New Seller Lead'}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <SellerLeadForm initialData={selectedLead || undefined} onSubmitSuccess={onFormSubmitSuccess} />
          </div>
        </DialogContent>
      </Dialog>
      
      {/* View Lead Modal */}
      <Dialog open={showViewModal} onOpenChange={setShowViewModal}>
        <DialogContent className="max-w-2xl">
            <DialogHeader>
                <DialogTitle>Lead Details - {selectedLead?.sellerFullName}</DialogTitle>
                <DialogDescription>
                    A complete overview of the seller lead.
                </DialogDescription>
            </DialogHeader>
            {selectedLead && (
                 <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto">
                    <Card>
                        <CardHeader>
                            <CardTitle className='text-lg'>Seller Information</CardTitle>
                        </CardHeader>
                        <CardContent className='text-sm space-y-1'>
                             <p><strong>Name:</strong> {selectedLead.sellerFullName}</p>
                            <p><strong>Phone:</strong> {selectedLead.sellerPhone}</p>
                            <p><strong>Email:</strong> {selectedLead.sellerEmail || 'N/A'}</p>
                            <p><strong>Reason for Selling:</strong> {(selectedLead as any).reasonForSelling || 'N/A'}</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle className='text-lg'>Unit Information</CardTitle>
                        </CardHeader>
                        <CardContent className='text-sm space-y-1'>
                            <p><strong>Unit:</strong> {selectedLead.year} {selectedLead.make}</p>
                            <p><strong>Size:</strong> {(selectedLead as any).unitSize}</p>
                            <p><strong>Bed/Bath:</strong> {selectedLead.bedrooms} / {selectedLead.baths}</p>
                            <p><strong>Asking Price:</strong> {formatCurrency(selectedLead.askingPrice)}</p>
                        </CardContent>
                    </Card>
                    {(selectedLead.documentUrls && selectedLead.documentUrls.length > 0) && (
                      <Card>
                          <CardHeader>
                              <CardTitle className='text-lg'>Documents</CardTitle>
                          </CardHeader>
                          <CardContent className='grid grid-cols-2 md:grid-cols-3 gap-4'>
                              {selectedLead.documentUrls.map((url, index) => (
                                <div key={index} className="group relative">
                                  <a href={url} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center justify-center gap-2 p-4 border rounded-md text-primary hover:bg-accent aspect-square">
                                    <FileText className='h-12 w-12' />
                                    <span className='text-sm text-center truncate w-full'>Document {index + 1}</span>
                                  </a>
                                  <a href={url} download target="_blank" rel="noopener noreferrer">
                                    <Button size="icon" className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Download className="h-4 w-4" />
                                    </Button>
                                  </a>
                                </div>
                              ))}
                          </CardContent>
                      </Card>
                    )}
                     {(selectedLead.photoUrls && selectedLead.photoUrls.length > 0) && (
                      <Card>
                          <CardHeader>
                              <CardTitle className='text-lg'>Photo Gallery</CardTitle>
                          </CardHeader>
                          <CardContent className='grid grid-cols-2 md:grid-cols-3 gap-4'>
                              {selectedLead.photoUrls.map((url, index) => (
                                <div key={index} className="group relative">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img  src={url} alt={`Lead photo ${index + 1}`} className="rounded-md object-cover aspect-square" />
                                   <a href={url} download target="_blank" rel="noopener noreferrer">
                                    <Button size="icon" className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Download className="h-4 w-4" />
                                    </Button>
                                  </a>
                                </div>
                              ))}
                          </CardContent>
                      </Card>
                    )}
                </div>
            )}
        </DialogContent>
      </Dialog>
      
      {/* Make Offer Modal */}
      <Dialog open={showOfferModal} onOpenChange={setShowOfferModal}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Make Offer for {selectedLead?.sellerFullName}</DialogTitle>
                <DialogDescription>
                    Enter the offer price. This will generate a contract and send it to the seller via DocuSign. The status will be updated to "Offer Made".
                </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="offer-price">Offer Price ($)</Label>
                <Input
                  id="offer-price"
                  type="number"
                  placeholder="e.g., 45000"
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setShowOfferModal(false)}>Cancel</Button>
                <Button onClick={handleGenerateAndSendOffer} disabled={isGenerating || !offerPrice}>
                    {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    {isGenerating ? 'Processing...' : 'Generate & Send Offer'}
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Close Deal Modal */}
      <Dialog open={showCloseDealModal} onOpenChange={setShowCloseDealModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close Deal: {selectedLead?.sellerFullName}</DialogTitle>
            <DialogDescription>
              To finalize this deal, please confirm the settled amount and connect the buyer.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="settle-amount" className="text-right">
                Settle Amount
              </Label>
              <Input
                id="settle-amount"
                type="number"
                value={closingInfo.settledAmount}
                onChange={(e) => setClosingInfo(prev => ({...prev, settledAmount: e.target.value}))}
                className="col-span-3"
                placeholder="Final sale price"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="buyer-select" className="text-right">
                Buyer
              </Label>
              <Select
                value={closingInfo.buyerId}
                onValueChange={(value) => setClosingInfo(prev => ({...prev, buyerId: value}))}
              >
                <SelectTrigger id="buyer-select" className="col-span-3">
                  <SelectValue placeholder="Select a buyer" />
                </SelectTrigger>
                <SelectContent>
                  {buyers?.map(buyer => (
                    <SelectItem key={buyer.id} value={buyer.id}>
                      {buyer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
             {!isBuyerProfileComplete(closingInfo.buyerId) && closingInfo.buyerId && (
                <p className="col-span-4 text-center text-sm text-destructive">
                    This buyer's profile is incomplete. Please update their details before proceeding.
                </p>
             )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCloseDealModal(false)}>Cancel</Button>
            <Button onClick={handleCloseDeal} disabled={!closingInfo.settledAmount || !closingInfo.buyerId || isGenerating || !isBuyerProfileComplete(closingInfo.buyerId)}>
               {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Proceed to Documents
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Delete Confirmation Dialog */}
       <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the lead for {selectedLead?.sellerFullName}.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </div>
  );
}
