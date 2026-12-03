import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MaterialIcon } from '../components/MaterialIcon';
import { BottomNav } from '../components/Navigation';
import { request } from '../lib/api';
import { formatShortDate } from '../lib/media';

interface ReminderItem {
  id: string;
  cowId: string;
  cowName: string;
  vaccineName: string;
  dueDate: string;
  daysUntilDue: number;
}

interface CowItem {
  id: string;
  name: string;
  breed: string;
}

export function Vaccines() {
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [cows, setCows] = useState<CowItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [remRes, cowsRes] = await Promise.all([
        request<{ reminders: ReminderItem[] }>('/api/reminders'),
        request<{ cows: CowItem[] }>('/api/cows'),
      ]);
      setReminders(remRes.reminders);
      setCows(cowsRes.cows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function markDone(id: string) {
    await request(`/api/vaccinations/${id}/done`, { method: 'PATCH' });
    await loadData();
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col pb-[96px]">
        <header className="px-4 pt-5 pb-3">
          <span className="text-[12px] font-semibold text-[#5B5F5F]">Kesehatan Ternak</span>
          <h1 className="font-headline text-[22px] font-bold text-[#1A202C]">
            Pengingat &amp; Jadwal Vaksin
          </h1>
        </header>

        <main className="px-4 flex flex-col gap-6 flex-1">
          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
              Jatuh Tempo Terdekat (≤ 7 Hari)
            </h2>

            {loading ? (
              <div className="bg-white rounded-[24px] p-5 h-24 animate-pulse" />
            ) : reminders.length === 0 ? (
              <div className="bg-[#E6F9F0] text-[#005231] rounded-[24px] p-5 flex items-center gap-3">
                <MaterialIcon name="check_circle" className="text-[28px]" filled />
                <p className="text-[15px] font-semibold">
                  Semua jadwal vaksin dalam 7 hari ke depan sudah beres.
                </p>
              </div>
            ) : (
              reminders.map((r) => {
                const overdue = r.daysUntilDue < 0;
                const badgeText = overdue
                  ? `Terlambat ${Math.abs(r.daysUntilDue)} hari`
                  : r.daysUntilDue === 0
                    ? 'Hari ini'
                    : `${r.daysUntilDue} hari lagi`;

                return (
                  <article
                    key={r.id}
                    className={`rounded-[24px] p-4 flex items-center justify-between gap-3 ${
                      overdue ? 'bg-[#F2F6E8]' : 'bg-white'
                    }`}
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span
                        className={`text-[12px] font-semibold ${
                          overdue ? 'text-[#BF0715]' : 'text-[#6E3900]'
                        }`}
                      >
                        {badgeText} · {formatShortDate(r.dueDate)}
                      </span>
                      <h3 className="font-headline text-[16px] font-bold text-[#1A202C] truncate">
                        {r.vaccineName}
                      </h3>
                      <Link
                        to={`/sapi/${r.cowId}`}
                        className="text-[13px] font-semibold text-[#005231] hover:underline"
                      >
                        {r.cowName}
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => markDone(r.id)}
                      className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#0F2A3D] text-white text-[13px] font-semibold shrink-0 cursor-pointer"
                    >
                      Tandai Selesai
                    </button>
                  </article>
                );
              })
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-[18px] font-bold text-[#1A202C]">
              Kelola Jadwal per Sapi
            </h2>
            <div className="grid grid-cols-1 gap-3">
              {cows.map((c) => (
                <Link
                  key={c.id}
                  to={`/sapi/${c.id}`}
                  className="bg-white rounded-[20px] p-4 flex items-center justify-between gap-3 hover:shadow-sm transition-shadow"
                >
                  <div>
                    <h3 className="font-headline text-[16px] font-bold text-[#1A202C]">
                      {c.name}
                    </h3>
                    <span className="text-[14px] text-[#5B5F5F]">{c.breed}</span>
                  </div>
                  <MaterialIcon name="chevron_right" className="text-[22px] text-[#5B5F5F]" />
                </Link>
              ))}
            </div>
          </section>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
