const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function resetPasswordEmail(name: string, link: string, minutes: number) {
  const button = (label: string) =>
    `<a href="${esc(link)}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:10px 22px;border-radius:8px;font-weight:bold">${label}</a>`;
  return `<div style="font-family:Tahoma,Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e5e7eb;border-radius:12px;padding:24px">
    <div dir="rtl" style="text-align:right">
      <h2 style="color:#2563eb;margin-top:0">موعد</h2>
      <p>مرحباً ${esc(name)}، وصلنا طلب لإعادة تعيين كلمة المرور لحسابك.</p>
      <p>${button('تعيين كلمة مرور جديدة')}</p>
      <p style="color:#6b7280;font-size:13px">الرابط صالح لمدة ${minutes} دقيقة ولمرة واحدة. إذا لم تطلب ذلك تجاهل هذه الرسالة.</p>
    </div>
    <hr style="border:0;border-top:1px solid #e5e7eb">
    <div dir="ltr" style="color:#374151;font-size:13px">
      <p>Hello ${esc(name)}, we received a request to reset your Mawid password.</p>
      <p>${button('Set a new password')}</p>
      <p style="color:#6b7280">The link is valid for ${minutes} minutes and can be used once. If you did not ask for it, ignore this e-mail.</p>
    </div></div>`;
}
