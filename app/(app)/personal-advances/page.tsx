'use client';

import { useState, useMemo } from 'react';
import { collection, query, where, doc } from 'firebase/firestore';
import { useFirestore, useCollection, WithId, useUser } from '@/firebase';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal, FileText, Send, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { generatePromissoryNote } from '@/ai/flows/generate-promissory-note';
import { updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { v4 as uuidv4 } from 'uuid';

type PersonalAdvance = {
  userId: string;
  dealId: string;
  totalAmount: number;
  advanceDate: string;
  status: 'active' | 'repaid' | 'overdue';
};
type AdvanceDocument = WithId<PersonalAdvance>;

type PromissoryNote = {
  advanceId: string;
  borrowerName: string;
  amount: number;
  status: 'draft' | 'sent' | 'signed' | 'void';
  noteText?: string;
};
type NoteDocument = WithId<PromissoryNote>;

type SellerLead = {
  sellerFullName: string;
  address: string;
};
type SellerLeadDocument = WithId<SellerLead>;

const formatCurrency = (amount: number | undefined) => {
  if (amount === undefined || amount === null) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};

const formatDate = (dateString: string | undefined) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleDateString();
};

export default function PersonalAdvancesPage() {
  const firestore = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [selectedNote, setSelectedNote] = useState<NoteDocument | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const advancesQuery = useMemo(() => firestore ? collection(firestore, 'personal_advances'): null, [firestore]);
  const { data: advances, isLoading: isLoadingAdvances } = useCollection<AdvanceDocument>(advancesQuery);

  const notesQuery = useMemo(() => firestore ? collection(firestore, 'promissory_notes') : null, [firestore]);
  const { data: notes, isLoading: isLoadingNotes } = useCollection<NoteDocument>(notesQuery);
  
  const leadsQuery = useMemo(() => firestore ? collection(firestore, 'sellerLeads') : null, [firestore]);
  const { data: leads, isLoading: isLoadingLeads } = useCollection<SellerLeadDocument>(leadsQuery);

  const notesByAdvanceId = useMemo(() => {
    return notes?.reduce((acc, note) => {
      acc[note.advanceId] = note;
      return acc;
    }, {} as { [key: string]: NoteDocument }) || {};
  }, [notes]);
  
  const leadsById = useMemo(() => {
    return leads?.reduce((acc, lead) => {
      acc[lead.id] = lead;
      return acc;
    }, {} as { [key: string]: SellerLeadDocument }) || {};
  }, [leads]);

  const isLoading = isLoadingAdvances || isLoadingNotes || isLoadingLeads;

  const handleGenerateNote = async (note: NoteDocument | undefined, advance: AdvanceDocument | undefined) => {
    if (!note || !advance || !user) return;

    setSelectedNote(note);
    setIsGenerating(true);

    const dealAddress = leadsById[advance.dealId]?.address || 'the associated property';
    
    try {
      const result = await generatePromissoryNote({
        borrowerName: note.borrowerName,
        lenderName: "Your Company Name", // Replace with actual company name
        principalAmount: note.amount,
        advanceDate: advance.advanceDate,
        repaymentTerms: `Lump sum repayable upon the successful closing of the deal involving ${dealAddress}.`,
      });

      if (result.noteText && firestore) {
        const noteRef = doc(firestore, 'promissory_notes', note.id);
        await updateDocumentNonBlocking(noteRef, { noteText: result.noteText, status: 'draft' });
        setSelectedNote(prev => prev ? { ...prev, noteText: result.noteText, status: 'draft' } : null);
        setShowNoteModal(true);
        toast({ title: "Note Generated!", description: "The promissory note is ready for review." });
      }
    } catch (error) {
      toast({ variant: "destructive", title: "Generation Failed", description: "Could not generate the note." });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendForSignature = async (note: NoteDocument | undefined) => {
    if (!note || !firestore) return;
    
    setIsGenerating(true);
    // Simulate DocuSign process
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const noteRef = doc(firestore, 'promissory_notes', note.id);
    await updateDocumentNonBlocking(noteRef, { status: 'sent', docuSignEnvelopeId: `sim_${uuidv4()}` });

    setShowNoteModal(false);
    toast({ title: "Note Sent!", description: "The promissory note has been sent for signature." });
    setIsGenerating(false);
  };
  
  const getStatusBadgeVariant = (status: string | undefined) => {
    switch (status) {
        case 'sent': return 'default';
        case 'signed': return 'default';
        default: return 'secondary';
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Personal Advances & Notes</CardTitle>
          <CardDescription>Track cash advances and manage their associated promissory notes.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Borrower</TableHead>
                <TableHead>Associated Deal</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Note Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">Loading data...</TableCell>
                </TableRow>
              ) : advances?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">No personal advances logged yet.</TableCell>
                </TableRow>
              ) : (
                advances?.map(advance => {
                  const note = notesByAdvanceId[advance.id];
                  const deal = leadsById[advance.dealId];
                  return (
                    <TableRow key={advance.id}>
                      <TableCell>{formatDate(advance.advanceDate)}</TableCell>
                      <TableCell>{note?.borrowerName || 'Unknown'}</TableCell>
                      <TableCell>{deal?.address || advance.dealId}</TableCell>
                      <TableCell>{formatCurrency(advance.totalAmount)}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(note?.status)}>{note?.status || 'Missing'}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                         <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem 
                                    onClick={() => handleGenerateNote(note, advance)}
                                    disabled={!note || note.status !== 'draft' || isGenerating}
                                >
                                    {isGenerating && selectedNote?.id === note?.id ? (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <FileText className="mr-2 h-4 w-4" />
                                    )}
                                    Generate/View Note
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={showNoteModal} onOpenChange={setShowNoteModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Promissory Note for {selectedNote?.borrowerName}</DialogTitle>
            <DialogDescription>Review the generated note before sending.</DialogDescription>
          </DialogHeader>
          <div className="py-4 max-h-[60vh] overflow-y-auto">
            <Textarea
              value={selectedNote?.noteText || 'Generating...'}
              readOnly
              className="min-h-[300px] font-mono text-xs"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNoteModal(false)}>Close</Button>
            <Button onClick={() => handleSendForSignature(selectedNote)} disabled={isGenerating || !selectedNote?.noteText}>
              {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send for Signature
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
