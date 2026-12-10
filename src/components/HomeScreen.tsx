import { ArrowRight, CloudRain, Waves } from 'lucide-react';

export function HomeScreen({
  onMonitor,
  onSimulator,
}: {
  onMonitor: () => void;
  onSimulator: () => void;
}) {
  return (
    <main className="min-h-screen overflow-hidden bg-[#071521] text-white">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8 lg:px-12">
        <header className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-cyan-300 text-slate-950">
            <Waves className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-wide">ZARACAY RESILIENTE</p>
            <p className="text-xs text-slate-400">Prevención y gestión de riesgos naturales</p>
          </div>
        </header>

        <section className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="max-w-2xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-900 bg-cyan-950/60 px-3 py-1.5 text-xs font-semibold text-cyan-200">
              <span className="h-2 w-2 rounded-full bg-cyan-300" />
              RÍO POVE · SANTO DOMINGO, ECUADOR
            </p>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Anticiparse a la lluvia puede <span className="text-cyan-300">hacer la diferencia.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Consulta el pronóstico y las señales preventivas, prepara tus próximos pasos y explora cómo la lluvia podría afectar el barrio.
            </p>

            <div className="mt-9 grid gap-4 sm:grid-cols-2">
              <button onClick={onMonitor} className="group rounded-2xl bg-cyan-300 p-5 text-left text-slate-950 transition hover:bg-cyan-200">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-950/10"><CloudRain className="h-6 w-6" /></span>
                <span className="mt-5 block font-display text-lg font-bold">Monitoreo preventivo</span>
                <span className="mt-1 block text-sm text-slate-800">Pronóstico, nivel de atención y guía anticipada</span>
                <span className="mt-5 flex items-center gap-2 text-sm font-bold">Abrir módulo <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
              </button>
              <button onClick={onSimulator} className="group rounded-2xl border border-slate-700 bg-slate-900 p-5 text-left transition hover:border-slate-500 hover:bg-slate-800">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-950 text-blue-300"><Waves className="h-6 w-6" /></span>
                <span className="mt-5 block font-display text-lg font-bold">Simulador 3D</span>
                <span className="mt-1 block text-sm text-slate-300">Explora el terreno, el cauce y escenarios de inundación</span>
                <span className="mt-5 flex items-center gap-2 text-sm font-bold">Abrir módulo <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
              </button>
            </div>
          </div>

          <aside className="relative hidden h-[440px] overflow-hidden rounded-[2rem] border border-slate-700 bg-gradient-to-br from-cyan-950 via-slate-900 to-blue-950 p-7 lg:block">
            <div className="absolute -right-12 -top-12 h-64 w-64 rounded-full bg-cyan-400/10 blur-2xl" />
            <div className="absolute bottom-10 left-0 right-0 h-32 -skew-y-6 bg-blue-600/30" />
            <div className="absolute bottom-0 left-0 right-0 h-24 bg-blue-500/50" />
            <div className="relative flex h-full flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>PREPARACIÓN COMUNITARIA</span><CloudRain className="h-5 w-5 text-cyan-300" />
              </div>
              <div className="max-w-sm rounded-2xl border border-white/10 bg-slate-950/55 p-5 backdrop-blur">
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Una alerta útil da tiempo para actuar</p>
                <p className="mt-3 font-display text-2xl font-bold">Revisa. Prepárate. Sigue fuentes oficiales.</p>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">El sistema estima una señal preventiva con el pronóstico; las autoridades determinan las alertas y evacuaciones oficiales.</p>
              </div>
              <div className="flex items-center gap-3 text-sm text-cyan-100"><span className="h-px w-12 bg-cyan-300" /> Río Pove · Barrio Zaracay</div>
            </div>
          </aside>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-500">
          <span>Prototipo de apoyo y prevención comunitaria</span>
          <span>No reemplaza alertas oficiales, ECU 911 ni las decisiones de evacuación de las autoridades.</span>
        </footer>
      </div>
    </main>
  );
}
