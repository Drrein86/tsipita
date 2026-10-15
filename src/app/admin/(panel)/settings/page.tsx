import { SettingsManager } from "@/components/admin/settings-manager";
import { getSettings } from "@/lib/store";

export default async function AdminSettingsPage() {
  const settings = await getSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">הגדרות</h1>
        <p className="text-ash mt-2">
          פרטי העסק, שעות הפעילות ומצב ההזמנות.
        </p>
      </div>

      <SettingsManager settings={settings} />
    </div>
  );
}
