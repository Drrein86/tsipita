import { SettingsManager } from "@/components/admin/settings-manager";
import { SpecialHoursManager } from "@/components/admin/special-hours-manager";
import { requireAdmin } from "@/lib/auth";
import { paymentProviderStatus } from "@/lib/payments";
import { getSettings } from "@/lib/store";

export default async function AdminSettingsPage() {
  await requireAdmin("settings.edit");
  const settings = await getSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">הגדרות</h1>
        <p className="text-ash mt-2">פרטי העסק, שעות הפעילות, תשלום ומשלוחים.</p>
      </div>

      <SettingsManager settings={settings} provider={paymentProviderStatus()} />
      <SpecialHoursManager items={settings.specialHours} />
    </div>
  );
}
