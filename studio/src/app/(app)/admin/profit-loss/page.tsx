'use client';

import { useMemo } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { useFirestore, useCollection, WithId } from '@/firebase';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

type SellerLead = {
  sellerFullName: string;
  address: string;
  settledSalesAmount?: number;
  status: 'closed';
  createdAt: string;
};

type Expense = {
  dealId: string;
  amount: number;
};

type SellerLeadDocument = WithId<SellerLead>;
type ExpenseDocument = WithId<Expense>;

const formatCurrency = (amount: number | undefined) => {
  if (amount === undefined || amount === null) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};

export default function ProfitLossPage() {
  const firestore = useFirestore();

  const closedLeadsQuery = useMemo(
    () => firestore ? query(collection(firestore, 'sellerLeads'), where('status', '==', 'closed')) : null,
    [firestore]
  );
  const { data: closedLeads, isLoading: isLoadingLeads } = useCollection<SellerLeadDocument>(closedLeadsQuery);

  const expensesQuery = useMemo(
    () => firestore ? collection(firestore, 'expenses') : null,
    [firestore]
  );
  const { data: allExpenses, isLoading: isLoadingExpenses } = useCollection<ExpenseDocument>(expensesQuery);

  const profitData = useMemo(() => {
    if (!closedLeads || !allExpenses) return [];
    
    const expensesByDeal = allExpenses.reduce((acc, expense) => {
      if (expense.dealId) {
        if (!acc[expense.dealId]) {
          acc[expense.dealId] = 0;
        }
        acc[expense.dealId] += expense.amount;
      }
      return acc;
    }, {} as { [key: string]: number });

    return closedLeads
      .filter(lead => lead.settledSalesAmount && lead.settledSalesAmount > 0)
      .map(lead => {
        const totalExpenses = expensesByDeal[lead.id] || 0;
        const profit = lead.settledSalesAmount! - totalExpenses;
        return {
          ...lead,
          totalExpenses,
          profit,
        };
      })
      .sort((a, b) => b.profit - a.profit);
  }, [closedLeads, allExpenses]);
  
  const totalProfit = useMemo(() => {
    return profitData.reduce((sum, deal) => sum + deal.profit, 0);
  }, [profitData]);

  const isLoading = isLoadingLeads || isLoadingExpenses;

  return (
    <div className="space-y-6">
        <Card>
            <CardHeader>
                <CardTitle>Profit & Loss Statement</CardTitle>
                <CardDescription>
                    Review the profitability of all closed deals.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="text-4xl font-bold tracking-tight">
                    {formatCurrency(totalProfit)}
                </div>
                <p className="text-xs text-muted-foreground">
                    Total net profit from all deals
                </p>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Deal Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                        <TableHead>Deal</TableHead>
                        <TableHead>Settled Amount</TableHead>
                        <TableHead>Total Expenses</TableHead>
                        <TableHead>Net Profit</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                        <TableRow>
                            <TableCell colSpan={4} className="h-24 text-center">
                            Calculating profits...
                            </TableCell>
                        </TableRow>
                        ) : profitData.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={4} className="h-24 text-center">
                            No profitable closed deals found.
                            </TableCell>
                        </TableRow>
                        ) : (
                        profitData.map((deal) => (
                            <TableRow key={deal.id}>
                            <TableCell className="font-medium">
                                <Link href={`/sales`} className="text-primary hover:underline">
                                    {deal.sellerFullName} - {deal.address}
                                </Link>
                            </TableCell>
                            <TableCell>{formatCurrency(deal.settledSalesAmount)}</TableCell>
                            <TableCell className="text-destructive">{formatCurrency(deal.totalExpenses)}</TableCell>
                            <TableCell className="font-bold">
                                <Badge variant={deal.profit > 0 ? 'default' : 'destructive'}>
                                    {formatCurrency(deal.profit)}
                                </Badge>
                            </TableCell>
                            </TableRow>
                        ))
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    </div>
  );
}
