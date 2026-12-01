import { Avatar } from '@/components/Avatar'
import { Card } from '@/components/Card'

/** Kartu sambal berisi avatar inisial, nama, dan julukan. Mobile: mendatar; desktop: di tengah. */
export function ProfileCard({ name, nickname }) {
  return (
    <Card tone="sambal" className="flex items-center gap-3.5 p-[18px] lg:flex-col lg:gap-0 lg:p-7 lg:text-center">
      <Avatar name={name} size="lg" tone="kunyit" className="lg:hidden" />
      <Avatar name={name} size="xl" tone="kunyit" className="mb-3.5 hidden lg:grid" />
      <div className="min-w-0">
        <h2 className="truncate text-xl lg:text-[28px]">{name}</h2>
        <p className="text-[13px] opacity-90 lg:mt-1 lg:text-[15px]">{nickname}</p>
      </div>
    </Card>
  )
}
