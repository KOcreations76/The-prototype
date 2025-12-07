'use client';

import { useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useUser, initiateEmailSignIn } from '@/firebase';
import { Home } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

const signInSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export default function LoginPage() {
  const router = useRouter();
  const { user, isUserLoading, auth } = useUser();

  const signInForm = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (user) {
      router.push('/');
    }
  }, [user, router]);

  const onSignInSubmit = (values: z.infer<typeof signInSchema>) => {
    if (!auth) return;
    initiateEmailSignIn(auth, values.email, values.password);
  };
  

  if (isUserLoading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Card className="w-full max-w-sm">
          <CardHeader>
             <Skeleton className="h-8 w-3/4" />
             <Skeleton className="h-4 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
          <CardFooter>
            <Skeleton className="h-10 w-full" />
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className='absolute top-4 left-4 flex items-center gap-2 text-lg font-semibold'>
            <Home className="h-6 w-6" />
            <span>Mobile Home CRM</span>
        </div>
        <Card className="w-full max-w-sm">
        <CardHeader>
            <CardTitle>Welcome Back</CardTitle>
            <CardDescription>
            Enter your credentials to access your account.
            </CardDescription>
        </CardHeader>
        <Form {...signInForm}>
            <form onSubmit={signInForm.handleSubmit(onSignInSubmit)}>
            <CardContent className="space-y-4">
                <FormField
                control={signInForm.control}
                name="email"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                        <Input
                        type="email"
                        placeholder="john.doe@example.com"
                        {...field}
                        />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={signInForm.control}
                name="password"
                render={({ field }) => (
                    <FormItem>
                    <div className="flex items-center justify-between">
                        <FormLabel>Password</FormLabel>
                    </div>
                    <FormControl>
                        <Input
                        type="password"
                        placeholder="••••••••"
                        {...field}
                        />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
            </CardContent>
            <CardFooter>
                <Button type="submit" className="w-full" disabled={!auth}>
                Sign In
                </Button>
            </CardFooter>
            </form>
        </Form>
        </Card>
    </div>
  );
}