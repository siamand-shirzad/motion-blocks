import type { BlockMeta } from "@/gallery/types";
import { ScreenOtpVerify } from "@/blocks/screen-otp-verify";

export const meta: BlockMeta = {
  slug: "screen-otp-verify",
  title: "Verify code",
  category: "app-screens",
  interaction: "Type",
  layout: "screen",
  description: "One-time-code screen: six boxes that type, paste and backspace as one field, auto-submit, a wave while verifying, success tick or shake, and a resend countdown.",
  controls: [
    { name: "length", label: "Digits", type: "range", min: 4, max: 8, default: 6 },
    { name: "resendSeconds", label: "Resend delay", type: "range", min: 5, max: 60, default: 30, unit: "s" },
  ],
};

export default function Demo({ length, resendSeconds }: { length: number; resendSeconds: number }) {
  return <ScreenOtpVerify key={`${length}-${resendSeconds}`} length={length} resendSeconds={resendSeconds} />;
}
