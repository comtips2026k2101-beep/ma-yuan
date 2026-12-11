type Hours = { day_of_week: number; open_time: string | null; close_time: string | null; is_closed: boolean };

export function getShopStatus(hours: Hours[], closures: { date: string }[] = []) {
  const bkkNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));
  const day = bkkNow.getDay();
  const today = bkkNow.toISOString().slice(0, 10);

  if (closures.some(c => c.date === today)) return { isOpen: false, label: '🔴 ปิดวันนี้ (วันหยุดพิเศษ)' };

  const h = hours.find(x => x.day_of_week === day);
  if (!h || h.is_closed || !h.open_time || !h.close_time) {
    return { isOpen: false, label: '🔴 ปิดวันนี้' };
  }

  const nowMin = bkkNow.getHours() * 60 + bkkNow.getMinutes();
  const [oh, om] = h.open_time.split(':').map(Number);
  const [ch, cm] = h.close_time.split(':').map(Number);
  const openMin = oh * 60 + om;
  const closeMin = ch * 60 + cm;

  if (nowMin >= openMin && nowMin < closeMin) {
    return { isOpen: true, label: `🟢 เปิดอยู่ตอนนี้ (ถึง ${h.close_time} น.)` };
  }
  return { isOpen: false, label: `🔴 ปิดแล้ว — เปิด ${h.open_time} น.` };
}
