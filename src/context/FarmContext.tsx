import React, { createContext, useContext, useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Farm } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';

interface FarmContextType {
  farms: Farm[];
  selectedFarm: Farm | null;
  setSelectedFarm: (farm: Farm | null) => void;
  loading: boolean;
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarm, setSelectedFarm] = useState<Farm | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    return auth.onAuthStateChanged(u => {
      setUser(u);
      if (!u) {
        setFarms([]);
        setSelectedFarm(null);
        setLoading(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'farms'), where('ownerId', '==', user.uid));
    const unsubscribeFarms = onSnapshot(q, (snapshot) => {
      const farmData: Farm[] = [];
      snapshot.forEach((doc) => {
        farmData.push({ ...doc.data() as Farm, id: doc.id });
      });
      setFarms(farmData);
      
      // Sync selectedFarm with latest data or set default
      setSelectedFarm(prev => {
        if (!prev) {
          return farmData.find(f => f.isDefault) || farmData[0] || null;
        }
        const updated = farmData.find(f => f.id === prev.id);
        return updated || farmData[0] || null;
      });
      
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'farms');
      setLoading(false);
    });

    return () => unsubscribeFarms();
  }, [user?.uid]);

  return (
    <FarmContext.Provider value={{ farms, selectedFarm, setSelectedFarm, loading }}>
      {children}
    </FarmContext.Provider>
  );
}

export function useFarm() {
  const context = useContext(FarmContext);
  if (context === undefined) {
    throw new Error('useFarm must be used within a FarmProvider');
  }
  return context;
}
