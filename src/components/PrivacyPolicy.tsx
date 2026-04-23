import { motion } from 'motion/react';
import { Shield, X, ArrowLeft } from 'lucide-react';

export function PrivacyPolicy({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 50 }}
      className="fixed inset-0 z-50 bg-[#050507] text-white overflow-y-auto p-6"
    >
      <div className="max-w-2xl mx-auto space-y-8 pb-20">
        <header className="flex items-center justify-between sticky top-0 bg-[#050507]/90 backdrop-blur-md py-4 z-10 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 rounded-xl">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Política de Privacidad</h1>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </header>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-blue-400 uppercase tracking-widest text-xs">1. Información que recopilamos</h2>
          <p className="text-gray-400 text-sm leading-relaxed">
            NexusSync utiliza el servicio de autenticación de Google (Google Auth) para identificarte de forma segura. Al iniciar sesión, accedemos a:
          </p>
          <ul className="list-disc list-inside text-gray-400 text-sm space-y-2 ml-4">
            <li>Tu dirección de correo electrónico institucional o personal.</li>
            <li>Tu nombre público de Google.</li>
            <li>Tu fotografía de perfil (con el único fin de personalizar tu experiencia en la cabecera).</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-blue-400 uppercase tracking-widest text-xs">2. Datos de Actividad</h2>
          <p className="text-gray-400 text-sm leading-relaxed">
            La aplicación almacena las categorías que creas y los registros de tiempo que generas. Estos datos están vinculados exclusivamente a tu identificador único de usuario (UID).
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-blue-400 uppercase tracking-widest text-xs">3. Uso de los Datos</h2>
          <p className="text-gray-400 text-sm leading-relaxed">
            Tus datos se utilizan únicamente para:
          </p>
          <ul className="list-disc list-inside text-gray-400 text-sm space-y-2 ml-4">
            <li>Sincronizar tus cronómetros entre diferentes dispositivos (PC, Móvil).</li>
            <li>Generar tus gráficos de análisis personalizados.</li>
            <li>Permitirte gestionar tu bitácora de actividad histórica.</li>
          </ul>
          <p className="text-gray-500 text-xs italic">
            * No vendemos, alquilamos ni compartimos tus datos con terceros.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-blue-400 uppercase tracking-widest text-xs">4. Ubicación y Seguridad</h2>
          <p className="text-gray-400 text-sm leading-relaxed">
            Toda la información se almacena en Google Cloud FireStore (dentro de la infraestructura de Google Firebase). Hemos implementado reglas de seguridad a nivel de base de datos que garantizan que solo tú puedas leer o escribir en tus propios datos.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-blue-400 uppercase tracking-widest text-xs">5. Tus Derechos</h2>
          <p className="text-gray-400 text-sm leading-relaxed">
            Puedes eliminar tus registros y categorías en cualquier momento directamente desde la interfaz de la aplicación. Para eliminar tu cuenta completa y todos los datos asociados, puedes contactar con soporte o simplemente dejar de usar el servicio; nosotros no conservaremos datos de cuentas inactivas por periodos indefinidos innecesarios.
          </p>
        </section>

        <footer className="pt-10 text-center">
          <button 
            onClick={onClose}
            className="inline-flex items-center gap-2 text-blue-400 font-bold text-xs uppercase tracking-[0.2em] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al Núcleo
          </button>
          <p className="text-[10px] text-gray-600 mt-8">Última actualización: Abril 2026</p>
        </footer>
      </div>
    </motion.div>
  );
}
