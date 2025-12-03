"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  UsersRound,
  LineChart,
  CalendarClock,
  Wallet,
  Receipt,
  ScanText,
  Home,
  Calculator,
  ShieldCheck,
  FileText,
  DollarSign,
  Landmark,
} from "lucide-react";

import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarSeparator,
  SidebarGroup,
  SidebarGroupLabel,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

const menuItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/buyers", label: "Buyers", icon: UsersRound },
  { href: "/sales", label: "Seller Leads", icon: LineChart },
  { href: "/appointments", label: "Appointments", icon: CalendarClock },
  { href: "/expenses", label: "Expenses", icon: Wallet },
  { href: "/purchase-orders", label: "Purchase Orders", icon: Receipt },
  { href: "/personal-advances", label: "Personal Advances", icon: Landmark },
  { href: "/value-estimator", label: "Value Estimator", icon: Calculator },
];

const adminMenuItems = [
    { href: "/admin/contracts", label: "Contracts", icon: ScanText },
    { href: "/admin/contract-templates", label: "Templates", icon: FileText },
    { href: "/admin/profit-loss", label: "Profit & Loss", icon: DollarSign },
]

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader>
        <Link href="/" className="flex items-center gap-2.5">
          <Button
            variant="ghost"
            size="icon"
            className="size-10 bg-primary/10 text-primary hover:bg-primary/20"
          >
            <Home className="size-5" />
          </Button>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <h2 className="text-lg font-bold tracking-tight text-sidebar-foreground">
              Mobile Home CRM
            </h2>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {menuItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <Link href={item.href}>
                <SidebarMenuButton
                  isActive={pathname.startsWith(item.href) && (item.href === '/' ? pathname === '/' : true)}
                  tooltip={{ children: item.label }}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <SidebarSeparator />
        <SidebarGroup>
            <SidebarGroupLabel className="flex items-center gap-2">
                <ShieldCheck />
                Admin
            </SidebarGroupLabel>
            <SidebarMenu>
                 {adminMenuItems.map((item) => (
                    <SidebarMenuItem key={item.href}>
                        <Link href={item.href}>
                            <SidebarMenuButton
                            isActive={pathname.startsWith(item.href)}
                            tooltip={{ children: item.label }}
                            >
                            <item.icon />
                            <span>{item.label}</span>
                            </SidebarMenuButton>
                        </Link>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="group-data-[collapsible=icon]:hidden" />
    </Sidebar>
  );
}
