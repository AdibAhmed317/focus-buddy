import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import { AppBar } from './components/AppBar';
import { ProProvider } from './contexts/ProContext';
import Index from './pages/Index';
import Analytics from './pages/Analytics';
import Blocking from './pages/Blocking';
import Presets from './pages/Presets';
import Upgrade from './pages/Upgrade';
import NotFound from './pages/NotFound';

const queryClient = new QueryClient();

// Full-page app: the same app bar as the popup above every screen, at a capped width.
const Shell = () => (
  <div className='min-h-screen bg-background'>
    <div className='mx-auto w-full max-w-[480px] border-x-bar border-foreground min-h-screen'>
      <AppBar />
      <main>
        <Outlet />
      </main>
    </div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ProProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route path='/' element={<Index />} />
              <Route path='/index.html' element={<Index />} />
              <Route path='/blocking' element={<Blocking />} />
              <Route path='/analytics' element={<Analytics />} />
              <Route path='/presets' element={<Presets />} />
              <Route path='/upgrade' element={<Upgrade />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path='*' element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ProProvider>
  </QueryClientProvider>
);

export default App;
