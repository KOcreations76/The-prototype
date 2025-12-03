"use client";

import Image from "next/image";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { usePathname, useRouter } from "next/navigation";
import { useUser } from "@/firebase";
import { signOut, updateProfile } from "firebase/auth";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { LogOut, Monitor, Moon, Sun, Camera, User as UserIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CameraCapture } from "@/components/camera-capture";
import { useToast } from "@/hooks/use-toast";


function getTitleFromPathname(pathname: string): string {
    if (pathname === '/') return 'Dashboard';
    const title = pathname.split('/').pop()?.replace(/-/g, ' ') ?? '';
    return title.charAt(0).toUpperCase() + title.slice(1);
}

export function Header() {
  const { user, auth } = useUser();
  const router = useRouter();
  const { toast } = useToast();
  const [theme, setTheme] = useState('dark');
  const [showCameraModal, setShowCameraModal] = useState(false);


  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
  }, []);

  const handleThemeChange = (newTheme: string) => {
    localStorage.setItem('theme', newTheme);
    setTheme(newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
  };
  
  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
      router.push('/login');
    }
  };

  const userAvatar = PlaceHolderImages.find((img) => img.id === "user-avatar");
  const pathname = usePathname();
  const title = getTitleFromPathname(pathname);

  const getInitials = (email: string | null | undefined) => {
    if (!email) return 'U';
    return email.charAt(0).toUpperCase();
  };

  const handleProfilePictureCaptured = async (photo: File) => {
    if (!user || !auth) {
        toast({ variant: 'destructive', title: 'Error', description: 'You must be logged in.'});
        return;
    }

    setShowCameraModal(false);
    toast({ title: 'Uploading...', description: 'Your new profile picture is being uploaded.' });

    try {
        const storage = getStorage();
        const filePath = `profile-pictures/${user.uid}/${photo.name}`;
        const storageRef = ref(storage, filePath);

        const snapshot = await uploadBytes(storageRef, photo);
        const downloadURL = await getDownloadURL(snapshot.ref);

        await updateProfile(user, { photoURL: downloadURL });

        toast({ title: 'Success!', description: 'Your profile picture has been updated.' });
        // The useUser hook will cause a re-render with the new photoURL automatically
    } catch (error) {
        console.error("Failed to update profile picture:", error);
        toast({ variant: 'destructive', title: 'Upload Failed', description: 'Could not update your profile picture.' });
    }
  }

  return (
    <>
      <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur-sm md:px-6">
        <div className="md:hidden">
          <SidebarTrigger />
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">{title}</h1>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="icon" className="rounded-full">
              <Avatar>
                {user?.photoURL ? (
                  <AvatarImage
                    src={user.photoURL}
                    alt={user.displayName || "User Avatar"}
                  />
                ) : userAvatar && (
                  <AvatarImage
                    src={userAvatar.imageUrl}
                    alt={userAvatar.description}
                    data-ai-hint={userAvatar.imageHint}
                  />
                )}
                <AvatarFallback>{getInitials(user?.email)}</AvatarFallback>
              </Avatar>
              <span className="sr-only">Toggle user menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setShowCameraModal(true)}>
                <Camera className="mr-2 h-4 w-4" />
                <span>Change Picture</span>
            </DropdownMenuItem>
            <DropdownMenuItem>
                <UserIcon className="mr-2 h-4 w-4" />
                <span>Profile Settings</span>
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {theme === 'light' ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                <span>Theme</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent>
                  <DropdownMenuItem onClick={() => handleThemeChange('light')}>
                    <Sun className="mr-2 h-4 w-4" />
                    Light
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleThemeChange('dark')}>
                    <Moon className="mr-2 h-4 w-4" />
                    Dark
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <Dialog open={showCameraModal} onOpenChange={setShowCameraModal}>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>Update Profile Picture</DialogTitle>
                </DialogHeader>
                <CameraCapture onCapture={handleProfilePictureCaptured} />
            </DialogContent>
        </Dialog>
    </>
  );
}