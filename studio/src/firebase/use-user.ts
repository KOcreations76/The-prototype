import { useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { useAuth } from "./use-auth";

export function useUser() {
  const auth = useAuth();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, setUser);
  }, [auth]);

  return user;
}

