'use client';

import { useState, useMemo } from 'react';
import { collection, query, orderBy } from 'firebase/firestore';
import { useFirestore, useCollection, WithId } from '@/firebase';
import { PurchaseOrderForm } from './purchase-order-form';
import { Button } from '@/components/ui/button';
import { PlusCircle, MoreHorizontal, Eye, Edit, Trash2 } from 'lucide-react';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type PurchaseOrder = {
    poNumber: string;
    status: 'draft' | 'submitted' | 'approved' | 'paid' | 'void';
    leadId: string;
    expenseId: string;
    items: { description: string; quantity: number; unitPrice: number; total: number }[];
    totalAmount: number;
    createdAt: string;
};

type PurchaseOrderDocument = WithId<PurchaseOrder>;

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};

const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
};

export default function PurchaseOrdersPage() {
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrderDocument | null>(null);

  const firestore = useFirestore();
  const purchaseOrdersQuery = useMemo(
    () => firestore ? query(collection(firestore, 'purchaseOrders'), orderBy('createdAt', 'desc')) : null,
    [firestore]
  );
  const { data: purchaseOrders, isLoading } = useCollection<PurchaseOrderDocument>(purchaseOrdersQuery);

  const handleNewPOClick = () => {
    setSelectedPO(null);
    setShowFormModal(true);
  };
  
  const handleEditClick = (po: PurchaseOrderDocument) => {
      // For now, view and edit will do the same
    setSelectedPO(po);
    setShowFormModal(true);
  };
  
  const onFormSubmitSuccess = () => {
    setShowFormModal(false);
    setSelectedPO(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Purchase Orders</h1>
        <Button onClick={handleNewPOClick}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Create New PO
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Manage Purchase Orders</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO Number</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">Loading purchase orders...</TableCell>
                </TableRow>
              ) : purchaseOrders?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">No purchase orders found.</TableCell>
                </TableRow>
              ) : (
                purchaseOrders?.map(po => (
                  <TableRow key={po.id}>
                    <TableCell className="font-medium">{po.poNumber}</TableCell>
                    <TableCell>{formatDate(po.createdAt)}</TableCell>
                    <TableCell>{formatCurrency(po.totalAmount)}</TableCell>
                    <TableCell><Badge className="capitalize">{po.status}</Badge></TableCell>
                    <TableCell className="text-right">
                       <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEditClick(po)}>
                              <Eye className="mr-2 h-4 w-4" /> View / Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive">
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
        </CardContent>
      </Card>
      
       <Dialog open={showFormModal} onOpenChange={setShowFormModal}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{selectedPO ? `PO #${selectedPO.poNumber}` : 'Create New Purchase Order'}</DialogTitle>
          </DialogHeader>
          <PurchaseOrderForm 
            initialData={selectedPO || undefined} 
            onSubmitSuccess={onFormSubmitSuccess}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
