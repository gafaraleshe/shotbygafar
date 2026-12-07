import { timeSlots } from "@/lib/availability";
import { addOns, allPackages, gbp } from "@/lib/packages";
import { createBooking } from "../../../actions";
import { Card, PageTitle, btnPrimary, field, label } from "../../../ui";

export default function NewBooking() {
  return (
    <>
      <PageTitle
        title="New booking"
        sub="For bookings from Instagram DMs, calls or repeat clients. It lands as a request — accept it to send the deposit invoice."
      />
      <form action={createBooking} className="grid gap-4 lg:grid-cols-2">
        <Card title="Client">
          <div className="space-y-3">
            <F name="name" l="Name" required />
            <F name="email" l="Email" type="email" required />
            <F name="phone" l="Phone" />
            <F name="instagram" l="Instagram" placeholder="@handle" />
          </div>
        </Card>
        <Card title="Shoot">
          <div className="space-y-3">
            <div>
              <label className={label} htmlFor="packageId">Package</label>
              <select id="packageId" name="packageId" className={field} required>
                {allPackages.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.price != null ? ` — ${gbp(p.price)}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <fieldset>
              <legend className={label}>Add-ons</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {addOns.map(a => (
                  <label key={a.id} className="flex items-center gap-2 text-[13.5px] text-ink-dim">
                    <input type="checkbox" name="addOns" value={a.id} /> {a.name} (+{gbp(a.price)})
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <F name="date" l="Date" type="date" required />
              <div>
                <label className={label} htmlFor="time">Start</label>
                <select id="time" name="time" className={field}>
                  {timeSlots.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <F name="location" l="Location" required />
            <F name="total" l="Agreed total (£) — optional" placeholder="Leave blank to use the package price" />
            <div>
              <label className={label} htmlFor="message">Notes from the client</label>
              <textarea id="message" name="message" rows={3} className={field} />
            </div>
          </div>
        </Card>
        <div className="lg:col-span-2">
          <button className={btnPrimary}>Create booking</button>
        </div>
      </form>
    </>
  );
}

function F({ name, l, type = "text", required, placeholder }: { name: string; l: string; type?: string; required?: boolean; placeholder?: string }) {
  return (
    <div>
      <label className={label} htmlFor={name}>{l}</label>
      <input id={name} name={name} type={type} required={required} placeholder={placeholder} className={field} />
    </div>
  );
}
