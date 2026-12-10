import ProductManager from '@/components/admin/ProductManager'
import ProfileManager from '@/components/admin/ProfileManager'

export default function AdminPage() {
  return (
    <main>
      <ProductManager />
      <ProfileManager />
    </main>
  )
}