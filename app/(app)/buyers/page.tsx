'use client';

import { useState, useMemo, useRef } from 'react';
import { collection, doc, writeBatch, query, where, orderBy } from 'firebase/firestore';
import {
  useFirestore,
  useCollection,
  WithId,
} from '@/firebase';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { BuyerForm } from './buyer-form';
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
import { MoreHorizontal, Trash2, Edit, Eye, PlusCircle, Upload, Home, Send, Copy, Phone } from 'lucide-react';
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
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { parse } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';

type Buyer = {
  name: string;
  email?: string;
  phone: string;
  location: string;
  homeType: 'singlewide' | 'doublewide' | 'any';
  priceRange: string;
  windZone: 'I' | 'II' | 'III';
  status: 'new' | 'contacted' | 'pre-approved' | 'touring' | 'offer-made' | 'under-contract' | 'closed' | 'inactive';
  contactNotes?: string;
  source?: string;
  createdAt: string;
};

type BuyerDocument = WithId<Buyer>;

type SellerLead = {
  sellerFullName: string;
  address: string;
  unitSize: 'Singlewide' | 'Doublewide' | 'Other';
  askingPrice?: number;
  status: 'new' | 'contacted' | 'assessment-scheduled' | 'offer-made' | 'accepted' | 'rejected' | 'closed' | 'deal dead';
};

type SellerLeadDocument = WithId<SellerLead>;

const statusOptions = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'pre-approved', label: 'Pre-Approved' },
  { value: 'touring', label: 'Touring' },
  { value: 'offer-made', label: 'Offer Made' },
  { value: 'under-contract', label: 'Under Contract' },
  { value: 'closed', label: 'Closed' },
  { value: 'inactive', label: 'Inactive' },
];

const parsePriceRange = (range: string): [number, number] => {
    if (!range) return [0, Infinity];
    if (range.startsWith('<')) {
        return [0, parseInt(range.replace(/<|\$|k/g, '')) * 1000];
    }
    if (range.endsWith('+')) {
        return [parseInt(range.replace(/\$|k|\+/g, '')) * 1000, Infinity];
    }
    const parts = range.split('-').map(p => parseInt(p.replace(/\$|k/g, '')) * 1000);
    return [parts[0] || 0, parts[1] || Infinity];
}

export default function BuyersPage() {
  const firestore = useFirestore();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [filterStatus, setFilterStatus] = useState('all');
  const [showFormModal, setShowFormModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedBuyer, setSelectedBuyer] = useState<BuyerDocument | null>(null);
  const [showMatchingHomesModal, setShowMatchingHomesModal] = useState(false);
  const [matchingHomesMessage, setMatchingHomesMessage] = useState('');

  const buyersQuery = useMemo(() => {
    if (!firestore) return null;
    const baseCollection = collection(firestore, 'buyers');
    if (filterStatus === 'all') {
      return query(baseCollection, orderBy('createdAt', 'desc'));
    }
    return query(baseCollection, where('status', '==', filterStatus), orderBy('createdAt', 'desc'));
  }, [firestore, filterStatus]);
  
  const { data: buyers, isLoading } = useCollection<BuyerDocument>(buyersQuery);
  
  const sellerLeadsQuery = useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'sellerLeads'), where('status', 'in', ['new', 'contacted', 'assessment-scheduled', 'offer-made', 'accepted']));
  }, [firestore]);
  const { data: sellerLeads } = useCollection<SellerLeadDocument>(sellerLeadsQuery);

  const findMatchingHomes = (buyer: BuyerDocument) => {
    if (!sellerLeads) return [];

    const [minPrice, maxPrice] = parsePriceRange(buyer.priceRange);

    return sellerLeads.filter(lead => {
      const isPriceMatch = lead.askingPrice && lead.askingPrice >= minPrice && lead.askingPrice <= maxPrice;
      const isTypeMatch = buyer.homeType === 'any' || buyer.homeType.toLowerCase() === lead.unitSize?.toLowerCase();
      // For now, location match is simple check if buyer location is in seller address
      const isLocationMatch = buyer.location && lead.address?.toLowerCase().includes(buyer.location.toLowerCase());

      return isPriceMatch && isTypeMatch && isLocationMatch;
    });
  };

  const handleFindMatchingHomesClick = (buyer: BuyerDocument) => {
    const matches = findMatchingHomes(buyer);
    let message = `Hi ${buyer.name}, we have some properties that match your criteria:\n\n`;

    if (matches.length > 0) {
      matches.forEach((lead, index) => {
        message += `${index + 1}. ${lead.address} - ${lead.unitSize} - $${lead.askingPrice?.toLocaleString()}\n`;
      });
    } else {
      message = `Hi ${buyer.name}, we're still looking for properties that match your criteria. We'll let you know as soon as we find something!`;
    }
    setMatchingHomesMessage(message);
    setSelectedBuyer(buyer);
    setShowMatchingHomesModal(true);
  };

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(matchingHomesMessage);
    toast({ title: "Message Copied!", description: "The message has been copied to your clipboard." });
  };


  const handleNewBuyerClick = () => {
    setSelectedBuyer(null);
    setShowFormModal(true);
  };

  const handleEditClick = (buyer: BuyerDocument) => {
    setSelectedBuyer(buyer);
    setShowFormModal(true);
  };
  
  const handleViewClick = (buyer: BuyerDocument) => {
    setSelectedBuyer(buyer);
    setShowViewModal(true);
  };

  const handleDeleteClick = (buyer: BuyerDocument) => {
    setSelectedBuyer(buyer);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (selectedBuyer && firestore) {
      const docRef = doc(firestore, 'buyers', selectedBuyer.id);
      deleteDocumentNonBlocking(docRef);
      setShowDeleteConfirm(false);
      setSelectedBuyer(null);
    }
  };

  const handleStatusUpdate = (buyerId: string, newStatus: string) => {
     if (firestore) {
        const docRef = doc(firestore, 'buyers', buyerId);
        updateDocumentNonBlocking(docRef, { status: newStatus, updatedAt: new Date().toISOString() });
     }
  };

  const onFormSubmitSuccess = () => {
    setShowFormModal(false);
    setSelectedBuyer(null);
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

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !firestore) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: header => header.trim(),
      complete: async (results) => {
        const buyersData = results.data as any[];
        if (buyersData.length === 0) {
          toast({
            variant: "destructive",
            title: "Import Error",
            description: "CSV file is empty or invalid.",
          });
          return;
        }

        const batch = writeBatch(firestore);
        let processedCount = 0;
        
        buyersData.forEach(row => {
            const name = row['Name'];
            const phone = row['Phone Number'];

            if (name && phone) {
                const homeTypeRaw = (row['Mobile Home Type'] || 'any').trim().toLowerCase();
                const windZoneRaw = (row['Wind Zone Requirements'] || '').trim();
                const statusRaw = (row['Status'] || 'new').trim().toLowerCase();
                const dateSubmitted = row['Date Lead Submitted'];
                
                let homeType: Buyer['homeType'] = 'any';
                if (homeTypeRaw.includes('single')) {
                    homeType = 'singlewide';
                } else if (homeTypeRaw.includes('double')) {
                    homeType = 'doublewide';
                }

                let windZone: Buyer['windZone'] = 'I';
                if (windZoneRaw.includes('2') || windZoneRaw.toUpperCase().includes('II')) {
                    windZone = 'II';
                } else if (windZoneRaw.includes('3') || windZoneRaw.toUpperCase().includes('III')) {
                    windZone = 'III';
                }

                const newBuyer: Omit<Buyer, 'createdAt'> & { createdAt?: string } = {
                    name: name,
                    phone: phone,
                    email: row['Email Address'] || '',
                    location: '', 
                    homeType: homeType,
                    priceRange: row['Budget'] || '',
                    windZone: windZone,
                    status: statusOptions.some(opt => opt.value === statusRaw) ? statusRaw as Buyer['status'] : 'new',
                    contactNotes: `Imported on ${new Date().toLocaleDateString()}`,
                    source: 'CSV Import',
                };

                const docRef = doc(collection(firestore, 'buyers'));
                
                let submissionDate;
                if (dateSubmitted) {
                    try {
                        // Use date-fns to parse common formats
                        const parsedDate = parse(dateSubmitted, 'P', new Date());
                        if (!isNaN(parsedDate.getTime())) {
                            submissionDate = parsedDate.toISOString();
                        } else {
                           // Fallback for ISO-like strings
                           const directDate = new Date(dateSubmitted);
                           if (!isNaN(directDate.getTime())) {
                                submissionDate = directDate.toISOString();
                           } else {
                               submissionDate = new Date().toISOString();
                           }
                        }
                    } catch {
                         submissionDate = new Date().toISOString();
                    }
                } else {
                    submissionDate = new Date().toISOString();
                }

                batch.set(docRef, { ...newBuyer, createdAt: submissionDate });
                processedCount++;
            }
        });

        if (processedCount === 0) {
           toast({
            variant: "destructive",
            title: "Import Error",
            description: "No valid buyer rows found. Make sure 'Name' and 'Phone Number' columns are present and correctly named.",
          });
          return;
        }

        try {
          await batch.commit();
          toast({
            title: "Import Successful",
            description: `${processedCount} buyer leads have been imported.`,
          });
        } catch (error) {
          console.error("Error importing buyers:", error);
          toast({
            variant: "destructive",
            title: "Import Failed",
            description: "An error occurred while saving the buyers.",
          });
        }
      },
      error: (error) => {
        console.error("CSV parsing error:", error);
        toast({
          variant: "destructive",
          title: "Import Error",
          description: "Failed to parse the CSV file.",
        });
      }
    });

    if (event.target) {
      event.target.value = '';
    }
  };
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Buyers Directory</h1>
        <div className="flex gap-2">
          <Button onClick={handleImportClick}>
            <Upload className="mr-2 h-4 w-4" />
            Import CSV
          </Button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv"
            className="hidden"
          />
          <Button onClick={handleNewBuyerClick}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Create New Buyer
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
                  <TableHead>Name</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Price Range</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date Lead Submitted</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-9 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                      <TableCell className="text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : (buyers || []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      No buyers found. Create your first buyer!
                    </TableCell>
                  </TableRow>
                ) : (
                  (buyers || []).map((buyer) => (
                    <TableRow key={buyer.id}>
                      <TableCell className="font-medium">{buyer.name}</TableCell>
                      <TableCell>
                        <div>{buyer.phone}</div>
                        <div className="text-xs text-muted-foreground truncate">{buyer.email}</div>
                      </TableCell>
                      <TableCell>{buyer.priceRange}</TableCell>
                      <TableCell>
                         <Select value={buyer.status || 'new'} onValueChange={(newStatus) => handleStatusUpdate(buyer.id, newStatus)}>
                            <SelectTrigger className='w-36 h-9'>
                                <SelectValue placeholder="Set status"/>
                            </SelectTrigger>
                            <SelectContent>
                                {statusOptions.map(opt => (
                                    <SelectItem key={opt.value} value={opt.value}>
                                        <Badge variant={buyer.status === 'closed' ? 'default' : 'secondary'} className='mr-2 capitalize'>{opt.label}</Badge>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>{formatDate(buyer.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                             <DropdownMenuItem onClick={() => handleFindMatchingHomesClick(buyer)}>
                               <Send className="mr-2 h-4 w-4" /> Send Homes
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleViewClick(buyer)}>
                              <Eye className="mr-2 h-4 w-4" /> View
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleEditClick(buyer)}>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDeleteClick(buyer)} className="text-destructive">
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedBuyer ? 'Edit Buyer' : 'Create New Buyer'}</DialogTitle>
            <DialogDescription>Fill out the form to add a new potential buyer to your list.</DialogDescription>
          </DialogHeader>
          <div className="py-4 max-h-[70vh] overflow-y-auto">
            <BuyerForm initialData={selectedBuyer || undefined} onSubmitSuccess={onFormSubmitSuccess} />
          </div>
        </DialogContent>
      </Dialog>
      
      {/* View Buyer Modal */}
      <Dialog open={showViewModal} onOpenChange={setShowViewModal}>
        <DialogContent className="max-w-lg">
            <DialogHeader>
                <DialogTitle>Buyer Details - {selectedBuyer?.name}</DialogTitle>
                <DialogDescription>
                    A complete overview of the buyer lead.
                </DialogDescription>
            </DialogHeader>
            {selectedBuyer && (
                 <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto text-sm">
                    <p><strong>Name:</strong> {selectedBuyer.name}</p>
                    <p><strong>Phone:</strong> {selectedBuyer.phone}</p>
                    <p><strong>Email:</strong> {selectedBuyer.email || 'N/A'}</p>
                    <p><strong>Desired City for Home:</strong> {selectedBuyer.location}</p>
                    <p><strong>Home Type:</strong> <span className='capitalize'>{selectedBuyer.homeType}</span></p>
                    <p><strong>Price Range:</strong> {selectedBuyer.priceRange}</p>
                    <p><strong>Wind Zone:</strong> {selectedBuyer.windZone}</p>
                    <p><strong>Status:</strong> <Badge variant='secondary' className='capitalize'>{selectedBuyer.status}</Badge></p>
                    <p><strong>Source:</strong> {selectedBuyer.source || 'N/A'}</p>
                    <p><strong>Date Lead Submitted:</strong> {formatDate(selectedBuyer.createdAt)}</p>
                    <p><strong>Contact Notes:</strong></p>
                    <p className="whitespace-pre-wrap p-2 border rounded-md bg-muted">{selectedBuyer.contactNotes || 'No notes yet.'}</p>
                </div>
            )}
        </DialogContent>
      </Dialog>

       {/* Matching Homes Modal */}
      <Dialog open={showMatchingHomesModal} onOpenChange={setShowMatchingHomesModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Matching Homes to {selectedBuyer?.name}</DialogTitle>
            <DialogDescription>
              We've found some homes that match this buyer's criteria. Copy the message below and send it via OpenPhone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <Label htmlFor="sms-message">SMS Message</Label>
            <Textarea
              id="sms-message"
              value={matchingHomesMessage}
              onChange={(e) => setMatchingHomesMessage(e.target.value)}
              rows={8}
            />
          </div>
          <DialogFooter>
             <Button variant="outline" asChild>
                <a href={`tel:${selectedBuyer?.phone}`} onClick={handleCopyToClipboard}>
                    <Phone className="mr-2 h-4 w-4" /> Copy & Open Phone
                </a>
            </Button>
            <Button onClick={handleCopyToClipboard}>
              <Copy className="mr-2 h-4 w-4" /> Copy Message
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
                        This action cannot be undone. This will permanently delete the buyer lead for {selectedBuyer?.name}.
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
