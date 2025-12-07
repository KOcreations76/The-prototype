'use client';

import { useMemo, useState, useEffect } from 'react';
import { collection, query, where, Timestamp } from 'firebase/firestore';
import { useFirestore, useCollection, WithId, useUser } from '@/firebase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, DollarSign, ArrowUpright, CalendarClock, UserPlus } from 'lucide-react';
import { SalesChart } from '@/components/sales-chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO, startOfDay, endOfDay, subDays } from 'date-fns';
import Link from 'next/link';

type Appointment = {
  title: string;
  description?: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  relatedLeadId?: string;
  leadType?: 'seller' | 'buyer';
};

type AppointmentDocument = WithId<Appointment>;

type Buyer = {
  status: 'new' | 'contacted' | 'pre-approved' | 'touring' | 'offer-made' | 'under-contract' | 'closed' | 'inactive';
}
type BuyerDocument = WithId<Buyer>;

type SellerLead = {
    status: 'closed';
    settledSalesAmount?: number;
    createdAt: string;
}
type SellerLeadDocument = WithId<SellerLead>;


const formatCurrency = (amount: number | undefined) => {
  if (amount === undefined || amount === null) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};


export default function DashboardPage() {
  const firestore = useFirestore();
  const { user } = useUser();
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    // Set the date on the client-side only to avoid hydration mismatch
    setToday(new Date());
  }, []);
  
  const activeBuyersQuery = useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'buyers'), where('status', 'not-in', ['closed', 'inactive']));
  }, [firestore]);
  const { data: activeBuyers, isLoading: isLoadingBuyers } = useCollection<BuyerDocument>(activeBuyersQuery);
  
  const thirtyDaysAgo = useMemo(() => {
    const now = new Date();
    return subDays(now, 30);
  }, []);

  const recentLeadsQuery = useMemo(() => {
    if (!firestore) return null;
    const thirtyDaysAgoISO = thirtyDaysAgo.toISOString();
    return query(
        collection(firestore, 'sellerLeads'), 
        where('createdAt', '>=', thirtyDaysAgoISO)
    );
  }, [firestore, thirtyDaysAgo]);

  const { data: recentLeads, isLoading: isLoadingRecentLeads } = useCollection(recentLeadsQuery);

  const closedLeadsQuery = useMemo(() => {
      if (!firestore) return null;
      return query(
          collection(firestore, 'sellerLeads'),
          where('status', '==', 'closed')
      );
  }, [firestore]);
  const { data: closedLeads, isLoading: isLoadingClosedLeads } = useCollection<SellerLeadDocument>(closedLeadsQuery);

  const appointmentsQuery = useMemo(() => {
    if (!firestore || !user || !today) return null;
    const start = startOfDay(today).toISOString();
    const end = endOfDay(today).toISOString();
    
    return query(
      collection(firestore, 'appointments'),
      where('startTime', '>=', start),
      where('startTime', '<=', end)
    );
  }, [firestore, user, today]);

  const { data: todaysAppointments, isLoading: isLoadingAppointments } = useCollection<AppointmentDocument>(appointmentsQuery);
  
  const totalRevenue = useMemo(() => {
      return closedLeads?.reduce((acc, lead) => acc + (lead.settledSalesAmount || 0), 0);
  }, [closedLeads]);
  
  const isLoading = isLoadingBuyers || isLoadingAppointments || isLoadingRecentLeads || isLoadingClosedLeads;

  const getLeadLink = (leadType?: 'seller' | 'buyer') => {
    if (leadType === 'seller') return '/sales';
    if (leadType === 'buyer') return '/buyers';
    return '#';
  };


  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Total Revenue
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-3/4" />
            ) : (
              <div className="text-2xl font-bold">{formatCurrency(totalRevenue)}</div>
            )}
            <p className="text-xs text-muted-foreground pt-1">
              From all closed deals
            </p>
          </CardContent>
        </Card>
        <Card>
            <Link href="/sales">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">New Leads</CardTitle>
                <UserPlus className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                {isLoading ? (
                <Skeleton className="h-8 w-1/4" />
                ) : (
                <div className="text-2xl font-bold">+{recentLeads?.length || 0}</div>
                )}
                <p className="text-xs text-muted-foreground pt-1">
                In the last 30 days
                </p>
            </CardContent>
            </Link>
        </Card>
        <Card>
            <Link href="/buyers">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium">Active Buyers</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    {isLoadingBuyers ? (
                    <Skeleton className="h-8 w-1/4" />
                    ) : (
                    <div className="text-2xl font-bold">{activeBuyers?.length || 0}</div>
                    )}
                    <p className="text-xs text-muted-foreground pt-1">
                    Currently in pipeline
                    </p>
                </CardContent>
            </Link>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Upcoming Closings</CardTitle>
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
             {isLoading ? (
              <Skeleton className="h-8 w-1/4" />
            ) : (
                <div className="text-2xl font-bold">0</div>
            )}
            <p className="text-xs text-muted-foreground pt-1">
              In the next 30 days
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SalesChart />
        <Card>
            <CardHeader>
                <CardTitle>Today's Appointments</CardTitle>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Time</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead>Link</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoadingAppointments ? (
                           <TableRow>
                                <TableCell colSpan={3} className="h-24 text-center">
                                    Loading appointments...
                                </TableCell>
                            </TableRow>
                        ) : todaysAppointments?.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={3} className="h-24 text-center">
                                    No appointments scheduled for today.
                                </TableCell>
                            </TableRow>
                        ) : (
                            todaysAppointments?.sort((a,b) => parseISO(a.startTime).getTime() - parseISO(b.startTime).getTime()).map((appt) => (
                            <TableRow key={appt.id}>
                                <TableCell className="font-medium">{format(parseISO(appt.startTime), 'h:mm a')}</TableCell>
                                <TableCell>{appt.title}</TableCell>
                                <TableCell>
                                    {appt.relatedLeadId ? (
                                        <Link href={getLeadLink(appt.leadType)} passHref>
                                            <Badge variant="secondary">View Lead</Badge>
                                        </Link>
                                    ) : (
                                      '-'
                                    )}
                                </TableCell>
                            </TableRow>
                        )))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
