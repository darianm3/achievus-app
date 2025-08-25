import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import ModernHeader from '@/components/layout/header-modern';
import { PersonalitySlider } from '@/components/settings/personality-slider';
import { PWASettings } from '@/components/settings/pwa-settings';

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <ModernHeader user={user} />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold mb-8 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Settings
          </h1>
          <div className="space-y-6">
            <PersonalitySlider />
            <PWASettings />
          </div>
        </div>
      </main>
    </div>
  );
}