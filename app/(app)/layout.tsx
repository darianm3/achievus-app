import ModernHeader from '@/components/layout/header-modern'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Toaster } from '@/components/ui/sonner'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <>
      <Toaster richColors position="top-center" />
      <div className="min-h-screen bg-white">
        <ModernHeader user={user} />
        {children}
      </div>
    </>
  )
}