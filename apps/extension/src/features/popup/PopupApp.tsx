import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppBar } from '../../components/AppBar';
import { ProProvider } from '../../contexts/ProContext';
import RandomFocusSound from '../../components/RandomFocusSound';
import Analytics from '../../pages/Analytics';
import Blocking from '../../pages/Blocking';
import Presets from '../../pages/Presets';

const queryClient = new QueryClient();

const PopupNav = () => (
  <div className='w-full h-full flex flex-col bg-background'>
    <AppBar />
    <main className='flex-1 overflow-y-auto'>
      <Routes>
        <Route path='/' element={<RandomFocusSound />} />
        <Route path='/analytics' element={<Analytics />} />
        <Route path='/blocking' element={<Blocking />} />
        <Route path='/presets' element={<Presets />} />
      </Routes>
    </main>
  </div>
);

export const PopupApp = () => {
  return (
    <div className='bg-background w-full h-full'>
      <QueryClientProvider client={queryClient}>
        <ProProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <MemoryRouter>
              <PopupNav />
            </MemoryRouter>
          </TooltipProvider>
        </ProProvider>
      </QueryClientProvider>
    </div>
  );
};
