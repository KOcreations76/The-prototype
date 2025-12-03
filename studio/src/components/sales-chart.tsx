'use client';

import { useMemo } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { useFirestore, useCollection, WithId } from '@/firebase';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ChartTooltip, ChartTooltipContent, ChartContainer } from "@/components/ui/chart";
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { Skeleton } from './ui/skeleton';

type SellerLead = {
  createdAt: string;
};
type SellerLeadDocument = WithId<SellerLead>;

const chartConfig = {
  leads: {
    label: "Seller Leads",
    color: "hsl(var(--primary))",
  },
};

export function SalesChart() {
  const firestore = useFirestore();

  const twelveMonthsAgo = useMemo(() => {
    const now = new Date();
    return startOfMonth(subMonths(now, 11));
  }, []);

  const leadsQuery = useMemo(() => {
    if (!firestore) return null;
    const twelveMonthsAgoISO = twelveMonthsAgo.toISOString();
    return query(
      collection(firestore, 'sellerLeads'),
      where('createdAt', '>=', twelveMonthsAgoISO)
    );
  }, [firestore, twelveMonthsAgo]);

  const { data: leads, isLoading } = useCollection<SellerLeadDocument>(leadsQuery);

  const chartData = useMemo(() => {
    if (!leads) return [];

    const monthlyCounts: { [key: string]: number } = {};

    // Initialize months
    for (let i = 0; i < 12; i++) {
      const month = format(subMonths(new Date(), i), 'yyyy-MM');
      monthlyCounts[month] = 0;
    }
    
    leads.forEach(lead => {
      try {
        const month = format(new Date(lead.createdAt), 'yyyy-MM');
        if (monthlyCounts.hasOwnProperty(month)) {
          monthlyCounts[month]++;
        }
      } catch (e) {
        console.warn(`Invalid date format for lead ${lead.id}: ${lead.createdAt}`);
      }
    });

    return Object.entries(monthlyCounts)
      .map(([month, count]) => ({
        month: format(new Date(month + '-02'), 'MMM'), // Use day 2 to avoid timezone issues
        leads: count,
      }))
      .reverse(); // To have chronological order in the chart
  }, [leads]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Seller Leads Breakdown</CardTitle>
        <CardDescription>By month for the last 12 months</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
            <div className="h-64 w-full flex items-center justify-center">
                <Skeleton className="h-full w-full" />
            </div>
        ) : (
            <ChartContainer config={chartConfig} className="h-64 w-full">
            <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                />
                <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    allowDecimals={false}
                />
                <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent indicator="dot" />}
                />
                <Bar dataKey="leads" fill="var(--color-leads)" radius={8} />
                </BarChart>
            </ResponsiveContainer>
            </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
