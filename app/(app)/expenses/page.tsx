'use client';

import { useState, useMemo } from 'react';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { useFirestore, useCollection, WithId } from '@/firebase';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { ExpenseForm } from './expense-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PlusCircle, Edit, Trash2 } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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


type Expense = {
    category: string;
    subType: string;
    amount: number;
    description: string;
    date: string;
    dealId: string;
    userId: string;
    status: 'pending' | 'approved' | 'rejected' | 'reimbursed';
    receiptUrl?: string;
    createdAt: string;
};

type ExpenseDocument = WithId<Expense>;

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};

const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
};

export default function ExpensesPage() {
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<ExpenseDocument | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<ExpenseDocument | null>(null);
  
  const firestore = useFirestore();
  const expensesQuery = useMemo(
    () => firestore ? query(collection(firestore, 'expenses'), orderBy('date', 'desc')) : null,
    [firestore]
  );
  const { data: expenses, isLoading } = useCollection<ExpenseDocument>(expensesQuery);

  const handleNewExpenseClick = () => {
    setSelectedExpense(null);
    setShowFormModal(true);
  };
  
  const handleEditClick = (expense: ExpenseDocument) => {
    setSelectedExpense(expense);
    setShowFormModal(true);
  };
  
  const handleDeleteClick = (expense: ExpenseDocument) => {
    setExpenseToDelete(expense);
  };

  const confirmDelete = () => {
    if (expenseToDelete && firestore) {
      const docRef = doc(firestore, 'expenses', expenseToDelete.id);
      deleteDocumentNonBlocking(docRef);
      setExpenseToDelete(null);
    }
  };

  const onFormSubmitSuccess = () => {
    setShowFormModal(false);
    setSelectedExpense(null);
  }

  return (
    <div className="space-y-6">
       <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Expense Log</h1>
        <Button onClick={handleNewExpenseClick}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Log New Expense
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Expenses</CardTitle>
        </CardHeader>
        <CardContent>
           <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      Loading expenses...
                    </TableCell>
                  </TableRow>
                ) : expenses?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      No expenses logged yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  expenses?.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{formatDate(expense.date)}</TableCell>
                      <TableCell><Badge variant="secondary" className="capitalize">{expense.category?.replace(/_/g, ' ')}</Badge></TableCell>
                      <TableCell className="font-medium">{expense.description}</TableCell>
                      <TableCell>{formatCurrency(expense.amount)}</TableCell>
                      <TableCell><Badge className="capitalize">{expense.status}</Badge></TableCell>
                      <TableCell className="text-right">
                         <Button variant="ghost" size="icon" onClick={() => handleEditClick(expense)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                         <Button variant="ghost" size="icon" className='text-destructive' onClick={() => handleDeleteClick(expense)}>
                            <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
        </CardContent>
      </Card>
      
       {/* Create/Edit Modal */}
      <Dialog open={showFormModal} onOpenChange={setShowFormModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedExpense ? 'Edit Expense' : 'Log New Expense'}</DialogTitle>
          </DialogHeader>
          <div className="py-4 max-h-[80vh] overflow-y-auto">
            <ExpenseForm initialData={selectedExpense || undefined} onSubmitSuccess={onFormSubmitSuccess} />
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!expenseToDelete} onOpenChange={(open) => !open && setExpenseToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the expense "{expenseToDelete?.description}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setExpenseToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
