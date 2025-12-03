'use client';

import { useState, useMemo } from 'react';
import { collection, query, where } from 'firebase/firestore';
import Link from 'next/link';
import {
  useFirestore,
  useCollection,
  WithId,
} from '@/firebase';
import { Button } from '@/components/ui/button';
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
import { Edit, Download } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

type SellerLead = {
  sellerFullName: string;
  address: string;
  contractStatus: 'Draft' | 'Ready' | 'Sent' | 'Completed';
  contractText?: string;
  createdAt: string;
};

type SellerLeadDocument = WithId<SellerLead>;

const statusOptions = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Ready', label: 'Ready' },
  { value: 'Sent', label: 'Sent' },
  { value: 'Completed', label: 'Completed' },
];

export default function ContractsAdminPage() {
  const firestore = useFirestore();
  const [filterStatus, setFilterStatus] = useState('all');

  const sellerLeadsQuery = useMemo(() => {
    if (!firestore) return null;
    if (filterStatus === 'all') {
      return query(
        collection(firestore, 'sellerLeads'),
        where('contractText', '!=', null)
      );
    }
    return query(
        collection(firestore, 'sellerLeads'), 
        where('contractStatus', '==', filterStatus)
    );
  }, [firestore, filterStatus]);
  
  const { data: leads, isLoading } = useCollection<SellerLeadDocument>(sellerLeadsQuery);

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
  };
  
  const getStatusBadgeVariant = (status: string | undefined) => {
    switch (status) {
      case 'Ready': return 'default';
      case 'Sent': return 'default';
      case 'Completed': return 'default';
      default: return 'secondary';
    }
  };

  const handleDownload = (lead: SellerLeadDocument) => {
    if (!lead.contractText) return;
    const blob = new Blob([lead.contractText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Contract - ${lead.sellerFullName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
            <CardTitle>Contracts Administration</CardTitle>
            <CardDescription>View and manage all generated contracts across all seller leads.</CardDescription>
        </CardHeader>
        <CardContent>
            <div className="flex items-center gap-4">
                <Select
                    value={filterStatus}
                    onValueChange={setFilterStatus}
                >
                    <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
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
                  <TableHead>Property Address</TableHead>
                  <TableHead>Date Created</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      Loading contracts...
                    </TableCell>
                  </TableRow>
                ) : leads?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      No contracts found with the selected status.
                    </TableCell>
                  </TableRow>
                ) : (
                  leads?.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">{lead.sellerFullName}</TableCell>
                      <TableCell>{lead.address}</TableCell>
                      <TableCell>{formatDate(lead.createdAt)}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(lead.contractStatus)}>
                            {lead.contractStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                            <Link href={`/sales`}>
                                <Edit className="h-4 w-4" />
                            </Link>
                        </Button>
                         <Button variant="ghost" size="sm" onClick={() => handleDownload(lead)} disabled={!lead.contractText}>
                           <Download className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
