import { ArrowLeft, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+1.5rem)]">
      <Link to="/login" className="flex min-h-tap items-center gap-2 self-start text-base font-semibold text-fg underline-offset-4 hover:underline">
        <ArrowLeft size={18} aria-hidden />
        Powrót
      </Link>
      <div className="flex items-center gap-2" translate="no">
        <Zap size={24} fill="currentColor" className="text-accent-ink" aria-hidden />
        <span className="text-xl font-extrabold tracking-tight">EL-VISION</span>
      </div>
      <h1 className="text-3xl font-extrabold leading-tight tracking-tight">{title}</h1>
      <div className="flex flex-col gap-5 text-base leading-relaxed [&_h2]:text-lg [&_h2]:font-bold [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Polityka prywatności">
      <p>EL-VISION to aplikacja do prowadzenia nadzoru instalacji elektrycznych: budów, wizyt, usterek, zadań i spraw biurowych.</p>
      <section>
        <h2>Jakie dane przetwarzamy</h2>
        <ul>
          <li>Przy logowaniu przez Google: imię i nazwisko, adres e-mail oraz identyfikator konta Google.</li>
          <li>Przy logowaniu e-mailem: adres e-mail, imię oraz jednokierunkowy skrót (hash) hasła – samego hasła nie przechowujemy.</li>
          <li>Dane, które sam wprowadzasz do aplikacji: budowy, wizyty, usterki, zadania, notatki, kontakty, zdjęcia i pliki.</li>
        </ul>
      </section>
      <section>
        <h2>Dane z konta Google</h2>
        <p>
          Z konta Google pobieramy wyłącznie podstawowe dane profilu (imię i nazwisko, adres e-mail, identyfikator konta) i używamy ich tylko do zalogowania Cię do aplikacji.
          Nie mamy dostępu do Twojej poczty, kalendarza, Dysku ani innych danych Google. Korzystanie z danych otrzymanych z interfejsów API Google jest zgodne z{" "}
          <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
            Zasadami dotyczącymi danych użytkownika usług Google API
          </a>
          , w tym z wymaganiami dotyczącymi ograniczonego użytkowania.
        </p>
      </section>
      <section>
        <h2>Udostępnianie i przechowywanie</h2>
        <p>
          Nie sprzedajemy ani nie udostępniamy Twoich danych osobom trzecim i nie używamy ich do reklam. Dane są przechowywane na serwerach Amazon Web Services w Unii Europejskiej
          (Frankfurt).
        </p>
      </section>
      <section>
        <h2>Pliki cookie</h2>
        <p>
          Aplikacja używa jednego, niezbędnego pliku cookie, który utrzymuje Twoją sesję po zalogowaniu. Nie stosujemy cookie analitycznych ani reklamowych. Przycisk „Zaloguj się
          przez Google” jest dostarczany przez Google i podlega{" "}
          <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
            polityce prywatności Google
          </a>
          .
        </p>
      </section>
      <section>
        <h2>Twoje prawa</h2>
        <p>
          Możesz poprosić administratora aplikacji o wgląd w swoje dane, ich poprawienie lub usunięcie konta wraz ze wszystkimi danymi. Dostęp aplikacji do konta Google możesz
          w każdej chwili odwołać na stronie{" "}
          <a className="underline" href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">
            myaccount.google.com/connections
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout title="Regulamin">
      <p>EL-VISION jest udostępniana w wersji testowej (POC). Korzystając z aplikacji, akceptujesz poniższe zasady.</p>
      <ul>
        <li>Aplikacja jest udostępniana „tak jak jest”, bez gwarancji dostępności, poprawności działania ani przydatności do określonego celu.</li>
        <li>Odpowiadasz za treści, zdjęcia i pliki, które dodajesz, oraz za zachowanie poufności danych logowania.</li>
        <li>Zalecamy zachowywanie własnych kopii ważnych dokumentów – dane w wersji testowej mogą zostać utracone.</li>
        <li>Administrator może zmienić lub wyłączyć aplikację albo zablokować konto naruszające te zasady.</li>
        <li>
          Zasady przetwarzania danych opisuje{" "}
          <Link className="underline" to="/privacy">
            Polityka prywatności
          </Link>
          .
        </li>
      </ul>
    </LegalLayout>
  );
}
