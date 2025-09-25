import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { useAuth } from './AuthContext';

// Foydalanuvchi ma'lumotlari uchun interfeys
interface IUserData {
  uid: string;
  email: string | null;
  role: 'superadmin' | 'admin' | null;
}

// Kontekst qiymati uchun interfeys
interface IUserContext {
  currentUser: IUserData | null;
  loading: boolean;
}

const UserContext = createContext<IUserContext | undefined>(undefined);

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

interface UserProviderProps {
  children: ReactNode;
}

export const UserProvider: React.FC<UserProviderProps> = ({ children }) => {
  const { currentUser: firebaseUser, loading: authLoading } = useAuth();
  const [userData, setUserData] = useState<IUserData | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  useEffect(() => {
    const fetchUserRole = async () => {
      setUserLoading(true);
      if (firebaseUser) {
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const fetchedData = userDocSnap.data();
          setUserData({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            role: fetchedData.role as 'superadmin' | 'admin' || null,
          });
        } else {
          // Agar foydalanuvchi bazada yo'q bo'lsa, uni oddiy admin sifatida saqlash
          setUserData({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            role: 'admin',
          });
        }
      } else {
        setUserData(null);
      }
      setUserLoading(false);
    };

    if (!authLoading) {
      fetchUserRole();
    }
  }, [firebaseUser, authLoading]);

  const value = { currentUser: userData, loading: authLoading || userLoading };

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};