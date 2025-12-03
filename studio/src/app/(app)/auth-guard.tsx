'use client';

import { useUser, useDoc } from '@/firebase';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestore } from '@/firebase';
import { doc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock } from 'lucide-react';

// Define the shape of the user profile document in Firestore
type CrmUser = {
  approved: boolean;
  suspended: boolean;
};

function PendingApprovalPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className="flex items-center justify-center gap-2">
            <Clock className="h-6 w-6" />
            Account Pending Approval
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Thank you for signing up! Your account is currently awaiting approval from an administrator.
            You will be able to log in once your account has been approved.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useUser();
  const router = useRouter();
  const firestore = useFirestore();

  // Create a memoized reference to the user's profile document
  const userProfileRef = useMemo(
    () => (user && firestore ? doc(firestore, 'crm_users', user.uid) : null),
    [user, firestore]
  );
  
  // Use the useDoc hook to get the user's profile data
  const { data: userProfile, isLoading: isProfileLoading } = useDoc<CrmUser>(userProfileRef);
  
  const [authStatus, setAuthStatus] = useState<'loading' | 'unauthenticated' | 'approved' | 'pending'>('loading');

  useEffect(() => {
    const totalLoading = isUserLoading || (user && isProfileLoading);

    if (totalLoading) {
      setAuthStatus('loading');
      return;
    }

    if (!user) {
      setAuthStatus('unauthenticated');
      router.push('/login');
      return;
    }

    // Check for user profile. If it exists, check the approved status.
    if (userProfile) {
      if (userProfile.approved) {
        setAuthStatus('approved');
      } else {
        setAuthStatus('pending');
      }
    } else if (!isProfileLoading) {
      // If profile is not loading and does not exist, they are pending (the profile is being created)
      setAuthStatus('pending');
    }

  }, [user, isUserLoading, userProfile, isProfileLoading, router]);

  if (authStatus === 'loading') {
    return (
      <div className="p-6 space-y-4">
        <div className="flex items-center space-x-4">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-[250px]" />
            <Skeleton className="h-4 w-[200px]" />
          </div>
        </div>
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (authStatus === 'pending') {
    return <PendingApprovalPage />;
  }

  if (authStatus === 'approved') {
    return <>{children}</>;
  }

  // Fallback for unauthenticated, though the redirect should handle it.
  return null;
}
