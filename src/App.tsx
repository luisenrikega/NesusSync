/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
  serverTimestamp,
  type FirestoreError
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Square, 
  History as HistoryIcon, 
  Settings, 
  LogOut, 
  Clock, 
  Calendar,
  ChefHat,
  Monitor,
  Lightbulb,
  Zap,
  Hexagon,
  Orbit,
  Atom,
  BarChart2,
  Trash2,
  User as UserIcon,
  ChevronRight,
  Plus,
  X,
  Palette,
  Target,
  Download,
  AlertCircle
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip,
  RadialBarChart,
  RadialBar
} from 'recharts';
import { 
  format, 
  startOfToday, 
  startOfWeek, 
  startOfMonth, 
  isWithinInterval, 
  endOfToday,
  differenceInSeconds
} from 'date-fns';
import { es } from 'date-fns/locale';

import { auth, db, loginWithGoogle, logout } from './lib/firebase';
import { cn, formatDuration } from './lib/utils';
import { type Task, type TimeLog } from './types';
import { PrivacyPolicy } from './components/PrivacyPolicy';

// Error Handler helper
const handleFirestoreError = (error: FirestoreError, operation: string, path: string) => {
  const errorInfo = {
    error: error.message,
    operationType: operation,
    path: path,
    authInfo: {
      userId: auth.currentUser?.uid || 'guest',
      email: auth.currentUser?.email || 'N/A',
      emailVerified: auth.currentUser?.emailVerified || false,
      isAnonymous: auth.currentUser?.isAnonymous || false,
      providerInfo: auth.currentUser?.providerData.map(p => ({
        providerId: p.providerId,
        displayName: p.displayName || '',
        email: p.email || ''
      })) || []
    }
  };
  console.error("Firestore Error:", JSON.stringify(errorInfo, null, 2));
};

const NexusSyncIcon = ({ size = "md", active = false }: { size?: "sm" | "md" | "lg", active?: boolean }) => {
  const dimensions = {
    sm: "w-8 h-8",
    md: "w-12 h-12",
    lg: "w-20 h-20"
  };
  
  const iconSizes = {
    sm: "w-4 h-4",
    md: "w-6 h-6",
    lg: "w-10 h-10"
  };

  return (
    <div className={cn("relative flex items-center justify-center", dimensions[size])}>
      {/* Outer Hexagon with glow */}
      <motion.div
        animate={active ? { 
          rotate: 360,
          scale: [1, 1.05, 1],
          boxShadow: ["0 0 10px rgba(59,130,246,0.2)", "0 0 20px rgba(59,130,246,0.4)", "0 0 10px rgba(59,130,246,0.2)"]
        } : { rotate: 0 }}
        transition={active ? { 
          rotate: { duration: 10, repeat: Infinity, ease: "linear" },
          scale: { duration: 2, repeat: Infinity, ease: "easeInOut" },
          boxShadow: { duration: 2, repeat: Infinity, ease: "easeInOut" }
        } : {}}
        className={cn(
          "absolute inset-0 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20 opacity-90",
          size === "lg" ? "rounded-3xl" : "rounded-xl"
        )}
      >
        <Hexagon className={cn("text-white/20 fill-white/5", size === "lg" ? "w-12 h-12" : "w-7 h-7")} strokeWidth={1} />
      </motion.div>

      {/* Orbiting Ring */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
        className="absolute z-10"
      >
        <Orbit className={cn("text-white", iconSizes[size])} strokeWidth={1.5} />
      </motion.div>

      {/* Center Atom / Core */}
      <motion.div
        animate={active ? { 
          scale: [1, 1.2, 1],
          opacity: [0.7, 1, 0.7]
        } : { scale: 1, opacity: 1 }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute z-20"
      >
        <div className={cn("bg-white rounded-full blur-[2px]", size === "sm" ? "w-1 h-1" : size === "md" ? "w-1.5 h-1.5" : "w-3 h-3")} />
      </motion.div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState<string | null>(null);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [categories, setCategories] = useState<Task[]>([]);
  const [view, setView] = useState<'timer' | 'history' | 'dashboard' | 'settings'>('timer');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#3B82F6');
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [dailyGoalHours, setDailyGoalHours] = useState(8);
  const [isExporting, setIsExporting] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setLogs([]);
      return;
    }

    const q = query(
      collection(db, 'timeLogs'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const newLogs = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as TimeLog[];
        setLogs(newLogs);
      },
      (error) => {
        handleFirestoreError(error, 'list', 'timeLogs');
      }
    );

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) {
      setCategories([]);
      return;
    }

    const q = query(
      collection(db, 'categories'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const newCategories = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Task[];
        setCategories(newCategories);
      },
      (error) => {
        handleFirestoreError(error, 'list', 'categories');
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Load Cloud Active Session
  useEffect(() => {
    if (!user) return;

    const unsubscribe = onSnapshot(doc(db, 'activeSessions', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setActiveTask(data.taskId);
        setIsTimerRunning(true);
        if (data.startTime) {
          const startTime = data.startTime.toDate();
          const diff = differenceInSeconds(new Date(), startTime);
          setSeconds(Math.max(0, diff));
        }
      } else {
        setIsTimerRunning(isPrevRunning => {
           if (isPrevRunning) {
              setActiveTask(null);
              setSeconds(0);
           }
           return false;
        });
      }
    });

    return () => unsubscribe();
  }, [user]);

  // Load User Settings
  useEffect(() => {
    if (!user) return;

    const unsubscribe = onSnapshot(doc(db, 'userSettings', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setDailyGoalHours(data.dailyGoalSeconds / 3600);
      }
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (isTimerRunning) {
      timerRef.current = setInterval(() => {
        setSeconds(s => s + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerRunning]);

  const startTimer = async (taskId: string) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'activeSessions', user.uid), {
        taskId,
        startTime: serverTimestamp(),
        userId: user.uid
      });
      // Local state will be updated by onSnapshot
    } catch (error: unknown) {
      handleFirestoreError(error as FirestoreError, 'create', 'activeSessions');
    }
  };

  const stopTimer = async () => {
    if (!activeTask || !user) return;

    const duration = seconds;
    const taskId = activeTask;
    
    // Optimistic UI
    setIsTimerRunning(false);
    setActiveTask(null);
    setSeconds(0);

    try {
      const batch = writeBatch(db);
      
      // Save log
      const logRef = doc(collection(db, 'timeLogs'));
      batch.set(logRef, {
        taskId,
        durationSeconds: duration,
        date: format(new Date(), 'yyyy-MM-dd'),
        userId: user.uid,
        createdAt: serverTimestamp()
      });

      // Clear active session
      batch.delete(doc(db, 'activeSessions', user.uid));

      await batch.commit();
    } catch (error: unknown) {
      handleFirestoreError(error as FirestoreError, 'transaction', 'stopTimer');
    }
  };

  const updateDailyGoal = async (hours: number) => {
    if (!user) return;
    setDailyGoalHours(hours);
    try {
      await setDoc(doc(db, 'userSettings', user.uid), {
        dailyGoalSeconds: hours * 3600,
        userId: user.uid
      }, { merge: true });
    } catch (error: unknown) {
      handleFirestoreError(error as FirestoreError, 'update', 'userSettings');
    }
  };

  const exportToCSV = () => {
    if (logs.length === 0) return;
    setIsExporting(true);
    
    const headers = ['Fecha', 'Categoría', 'Duración (seg)', 'Duración (formato)'];
    const rows = logs.map(log => {
      const cat = categories.find(c => c.id === log.taskId)?.name || 'Desconocida';
      return [
        log.date,
        cat,
        log.durationSeconds,
        formatDuration(log.durationSeconds)
      ];
    });

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `NexusSync_Reporte_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIsExporting(false);
  };

  const deleteLog = async (logId: string) => {
    if (!confirm('¿Estás seguro de que quieres eliminar este registro?')) return;
    try {
      await deleteDoc(doc(db, 'timeLogs', logId));
    } catch (error: unknown) {
      handleFirestoreError(error as FirestoreError, 'delete', 'timeLogs');
    }
  };

  const addCategory = async () => {
    if (!user || !newCategoryName.trim()) return;
    if (categories.length >= 10) {
      alert('Máximo 10 categorías permitidas.');
      return;
    }

    try {
      await addDoc(collection(db, 'categories'), {
        name: newCategoryName.trim(),
        color: newCategoryColor,
        userId: user.uid,
        createdAt: serverTimestamp()
      });
      setNewCategoryName('');
      setShowAddCategory(false);
    } catch (error: unknown) {
      handleFirestoreError(error as FirestoreError, 'create', 'categories');
    }
  };

  const deleteCategory = async (categoryId: string) => {
    if (!confirm('¿Eliminar categoría? Esto no borrará los registros pasados pero no podrás ver su nombre correctamente.')) return;
    try {
      await deleteDoc(doc(db, 'categories', categoryId));
    } catch (error: unknown) {
      handleFirestoreError(error as FirestoreError, 'delete', 'categories');
    }
  };

  const deleteAccountData = async () => {
    if (!user) return;
    const confirmDelete = confirm('⚠️ ATENCIÓN: Esta acción eliminará permanentemente TODAS tus categorías y registros de tiempo. No se puede deshacer. ¿Deseas continuar?');
    if (!confirmDelete) return;

    try {
      setLoading(true);
      // Delete all logs
      const logsSnapshot = await getDocs(query(collection(db, 'timeLogs'), where('userId', '==', user.uid)));
      const categoriesSnapshot = await getDocs(query(collection(db, 'categories'), where('userId', '==', user.uid)));
      
      const batch = writeBatch(db);
      logsSnapshot.forEach((doc) => batch.delete(doc.ref));
      categoriesSnapshot.forEach((doc) => batch.delete(doc.ref));
      
      await batch.commit();
      
      // Logout after deletion
      await logout();
      alert('Tus datos han sido eliminados correctamente del núcleo NexusSync.');
    } catch (error: unknown) {
      handleFirestoreError(error as FirestoreError, 'delete', 'all_data');
      alert('Hubo un error al intentar eliminar tus datos.');
    } finally {
      setLoading(false);
    }
  };

  const getStats = () => {
    const today = new Date();
    const startOfWk = startOfWeek(today, { weekStartsOn: 1 }); // Monday
    const startOfMo = startOfMonth(today);

    return {
      today: logs
        .filter(l => l.date === format(today, 'yyyy-MM-dd'))
        .reduce((acc, l) => acc + l.durationSeconds, 0),
      week: logs
        .filter(l => {
          const logDate = new Date(l.date + 'T00:00:00');
          return logDate >= startOfWk;
        })
        .reduce((acc, l) => acc + l.durationSeconds, 0),
      month: logs
        .filter(l => {
          const logDate = new Date(l.date + 'T00:00:00');
          return logDate >= startOfMo;
        })
        .reduce((acc, l) => acc + l.durationSeconds, 0),
      total: logs.reduce((acc, l) => acc + l.durationSeconds, 0)
    };
  };

  const stats = getStats();

  const getTotalTimeByTask = (taskId: string) => {
    return logs
      .filter(log => log.taskId === taskId)
      .reduce((acc, log) => acc + log.durationSeconds, 0);
  };

  const groupLogsByDate = () => {
    const groups: { [date: string]: TimeLog[] } = {};
    logs.forEach(log => {
      if (!groups[log.date]) groups[log.date] = [];
      groups[log.date].push(log);
    });
    return groups;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-zinc-200 border-t-zinc-800 rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#050507] relative overflow-hidden">
        <div className="absolute top-[-100px] left-[-100px] w-96 h-96 bg-glow-blue pointer-events-none rounded-full" />
        <div className="absolute bottom-[-100px] right-[-100px] w-[500px] h-[500px] bg-glow-purple pointer-events-none rounded-full" />

        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full text-center space-y-10 z-10 bg-white/5 backdrop-blur-2xl p-10 rounded-[40px] border border-white/10 shadow-2xl"
        >
          <div className="flex justify-center">
            <NexusSyncIcon size="lg" active />
          </div>
          <div>
            <h1 className="text-4xl font-bold tracking-tighter text-white">NEXUS<span className="text-blue-400 font-light">SYNC</span></h1>
            <p className="mt-4 text-gray-400 text-sm tracking-wide uppercase">Sincronización Temporal Avanzada</p>
          </div>
          <button
            onClick={loginWithGoogle}
            className="w-full flex items-center justify-center gap-4 px-6 py-5 bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl font-bold text-white hover:bg-white/20 transition-all shadow-xl active:scale-95 group overflow-hidden relative"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-white/5 to-blue-500/0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6" alt="Google" referrerPolicy="no-referrer" />
            VINCULAR NÚCLEO
          </button>

          <div className="pt-6">
            <button 
              onClick={() => setShowPrivacy(true)}
              className="text-[10px] text-gray-500 uppercase tracking-widest hover:text-gray-300 transition-colors"
            >
              Política de Privacidad
            </button>
          </div>
        </motion.div>
        
        <AnimatePresence>
          {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
        </AnimatePresence>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-[#050507] flex justify-center selection:bg-blue-500/30 selection:text-white relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-[-100px] left-[-100px] w-96 h-96 bg-glow-blue pointer-events-none rounded-full" />
      <div className="absolute bottom-[-100px] right-[-100px] w-[500px] h-[500px] bg-glow-purple pointer-events-none rounded-full" />
      
      {/* Main Container */}
      <div className="w-full max-w-md bg-white/5 backdrop-blur-2xl min-h-screen flex flex-col relative border-x border-white/5 shadow-2xl overflow-hidden">
        
        {/* Header */}
        <header className="px-6 pt-8 pb-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <NexusSyncIcon size="sm" active={isTimerRunning} />
            <div className="flex flex-col">
              <h1 className="text-xl font-bold tracking-tight text-white leading-none">Nexus<span className="text-blue-400 font-light ml-0.5">Sync</span></h1>
              <span className="text-[9px] uppercase tracking-widest text-gray-500 font-bold mt-1">Sincronizado</span>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {user?.photoURL && (
              <img 
                src={user.photoURL} 
                alt="Profile" 
                className="w-8 h-8 rounded-full border border-white/20 shadow-lg shadow-blue-500/10"
              />
            )}
            <button 
              onClick={() => setView('settings')}
              className={cn(
                "p-2 rounded-full border transition-colors",
                view === 'settings' ? "bg-blue-500/20 border-blue-500/40 text-blue-400" : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
              )}
              title="Ajustes y Perfil"
              aria-label="Ajustes y Perfil"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button 
              onClick={logout}
              className="p-2 bg-white/5 rounded-full border border-white/10 text-gray-400 hover:text-white transition-colors"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-6 pt-4 pb-32 z-10">
          <AnimatePresence mode="wait">
            {view === 'dashboard' ? (
               <motion.div
                 key="dashboard-view"
                 initial={{ opacity: 0, y: 20 }}
                 animate={{ opacity: 1, y: 0 }}
                 exit={{ opacity: 0, y: 20 }}
                 className="space-y-8"
               >
                 <div className="space-y-1">
                   <h2 className="text-2xl font-bold text-white tracking-tight">Análisis</h2>
                   <p className="text-sm text-gray-400">Distribución de tu flujo de tiempo.</p>
                 </div>

                 {logs.length > 0 || isTimerRunning ? (
                   <div className="space-y-8">
                      {/* Daily Goal Ring */}
                      <div className="bg-white/5 border border-white/10 rounded-[32px] p-8 flex flex-col items-center justify-center relative overflow-hidden backdrop-blur-md">
                         <div className="absolute top-4 left-6 flex items-center gap-2">
                            <Target className="w-3 h-3 text-blue-400" />
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Meta Diaria</span>
                         </div>
                         
                         <div className="relative w-48 h-48 flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                               <RadialBarChart 
                                 cx="50%" 
                                 cy="50%" 
                                 innerRadius="70%" 
                                 outerRadius="100%" 
                                 barSize={12} 
                                 data={[{
                                   name: 'Goal',
                                   value: Math.min(((stats.today + (isTimerRunning ? seconds : 0)) / (dailyGoalHours * 3600)) * 100, 100),
                                   fill: '#3B82F6'
                                 }]}
                                 startAngle={90}
                                 endAngle={450}
                               >
                                 <RadialBar
                                   background={{ fill: 'rgba(255,255,255,0.05)' }}
                                   dataKey="value"
                                   cornerRadius={10}
                                 />
                               </RadialBarChart>
                            </ResponsiveContainer>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                               <span className="text-4xl font-bold text-white leading-none">
                                 {Math.round(((stats.today + (isTimerRunning ? seconds : 0)) / (dailyGoalHours * 3600)) * 100)}%
                               </span>
                               <span className="text-[9px] text-gray-500 uppercase font-bold tracking-widest mt-2">{formatDuration(stats.today + (isTimerRunning ? seconds : 0))} / {dailyGoalHours}h</span>
                            </div>
                         </div>
                         
                         {(stats.today + (isTimerRunning ? seconds : 0)) >= dailyGoalHours * 3600 && (
                            <motion.div 
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className="mt-4 px-4 py-1.5 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-bold uppercase tracking-widest"
                            >
                              ¡Meta Cumplida! ⚡️
                            </motion.div>
                         )}
                      </div>

                      {/* Distribution Pie Chart */}
                      <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 h-64 relative overflow-hidden backdrop-blur-md">
                        <div className="absolute top-4 left-6 flex items-center gap-2">
                           <div className="w-2 h-2 rounded-full bg-blue-400" />
                           <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Reparto de Tareas</span>
                        </div>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={categories.map(t => ({
                                name: t.name,
                                value: logs.filter(l => l.taskId === t.id).reduce((acc, l) => acc + l.durationSeconds, 0),
                                color: t.color
                              })).filter(t => t.value > 0)}
                              innerRadius={60}
                              outerRadius={80}
                              paddingAngle={5}
                              dataKey="value"
                            >
                              {categories.map((t, index) => (
                                <Cell key={`cell-${index}`} fill={t.color} />
                              ))}
                            </Pie>
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: '#050507', 
                                border: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: '12px',
                                fontSize: '12px'
                              }}
                              formatter={(value: number) => [formatDuration(value), 'Tiempo']}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <Atom className="w-8 h-8 text-white/10" />
                        </div>
                      </div>

                      {/* Summary Cards */}
                      <div className="grid grid-cols-1 gap-4">
                        {categories.map(task => {
                          const total = logs.filter(l => l.taskId === task.id).reduce((acc, l) => acc + l.durationSeconds, 0);
                          if (total === 0) return null;
                          return (
                            <div key={task.id} className="bg-white/5 border border-white/5 p-4 rounded-2xl flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-white/5" style={{ color: task.color }}>
                                   <Zap className="w-4 h-4" />
                                </div>
                                <div>
                                   <p className="text-xs font-medium text-white">{task.name}</p>
                                   <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Total del Ciclo</p>
                                </div>
                              </div>
                              <p className="text-sm font-mono font-bold text-white">{formatDuration(total)}</p>
                            </div>
                          );
                        })}
                      </div>
                   </div>
                 ) : (
                   <div className="py-20 text-center opacity-40">
                     <BarChart2 className="w-12 h-12 mx-auto mb-4" />
                     <p className="text-sm">Inicia sincronización para generar datos.</p>
                   </div>
                 )}
               </motion.div>
            ) : view === 'timer' ? (
              <motion.div
                key="timer-view"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                {isTimerRunning ? (
                  <div className="py-8 text-center space-y-10">
                    <div className="bg-gradient-to-b from-white/10 to-transparent rounded-[40px] border border-white/10 p-10 flex flex-col items-center justify-center relative shadow-2xl backdrop-blur-sm overflow-hidden">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.08)_0%,_transparent_70%)] pointer-events-none" />
                      
                      <span className="text-[10px] text-blue-400 font-bold tracking-[0.4em] uppercase mb-8 z-10">
                        En ejecución: {categories.find(t => t.id === activeTask)?.name}
                      </span>
                      
                      <div className="text-7xl font-mono font-medium tracking-tighter tabular-nums text-white drop-shadow-2xl z-10">
                        {formatDuration(seconds)}
                      </div>

                      <div className="flex justify-center pt-10 z-10">
                        <motion.button
                          layoutId="action-button"
                          onClick={stopTimer}
                          className="flex items-center justify-center w-24 h-24 bg-red-500 hover:bg-red-600 rounded-full active:scale-95 shadow-lg shadow-red-500/20 transition-all outline-none"
                          aria-label="Detener cronómetro"
                        >
                          <Square className="w-8 h-8 text-white fill-current rounded-sm" strokeWidth={0} />
                        </motion.button>
                      </div>
                    </div>

                    {/* Stats bar */}
                    <div className="grid grid-cols-2 gap-4 px-2">
                      <div className="text-left bg-white/5 p-4 rounded-2xl border border-white/5">
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">Hoy</p>
                        <p className="text-xl font-bold text-white">{formatDuration(stats.today)}</p>
                      </div>
                      <div className="text-left bg-white/5 p-4 rounded-2xl border border-white/5">
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">Semana</p>
                        <p className="text-xl font-bold text-white">{formatDuration(stats.week)}</p>
                      </div>
                      <div className="text-left bg-white/5 p-4 rounded-2xl border border-white/5">
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">Mes</p>
                        <p className="text-xl font-bold text-white">{formatDuration(stats.month)}</p>
                      </div>
                      <div className="text-left bg-white/5 p-4 rounded-2xl border border-white/5">
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mb-1">General</p>
                        <p className="text-xl font-bold text-white">{formatDuration(stats.total)}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <h2 className="text-2xl font-bold text-white tracking-tight">Cronosección</h2>
                        <p className="text-sm text-gray-400">Selecciona o añade una tarea.</p>
                      </div>
                      {categories.length < 10 && (
                        <button
                          onClick={() => setShowAddCategory(true)}
                          className="p-3 bg-blue-500/20 text-blue-400 rounded-2xl border border-blue-500/20 hover:bg-blue-500/30 transition-all active:scale-90"
                          aria-label="Añadir nueva categoría"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      )}
                    </div>

                    {showAddCategory && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4 overflow-hidden shadow-2xl backdrop-blur-xl"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-bold text-blue-400 uppercase tracking-widest">Nueva Categoría</h3>
                          <button onClick={() => setShowAddCategory(false)} className="text-gray-500 hover:text-white" aria-label="Cerrar formulario">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <input 
                          type="text" 
                          placeholder="Nombre (ej. Gimnasio, Estudiar...)"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white placeholder:text-gray-600 outline-none focus:border-blue-500/50 transition-all"
                        />
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex gap-2 flex-wrap">
                            {['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#F43F5E', '#06B6D4'].map(color => (
                              <button
                                key={color}
                                onClick={() => setNewCategoryColor(color)}
                                className={cn(
                                  "w-6 h-6 rounded-full transition-transform active:scale-75",
                                  newCategoryColor === color ? "ring-2 ring-white scale-110" : "opacity-60"
                                )}
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                          <button 
                            onClick={addCategory}
                            disabled={!newCategoryName.trim()}
                            className="bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:hover:bg-blue-500 text-white px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all shadow-lg shadow-blue-500/20"
                          >
                            Crear
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {categories.length === 0 && !showAddCategory ? (
                      <div className="py-20 text-center border border-white/5 border-dashed rounded-[40px]">
                        <p className="text-sm text-gray-500">Aún no tienes categorías.</p>
                        <button 
                          onClick={() => setShowAddCategory(true)}
                          className="mt-4 text-blue-400 text-xs font-bold uppercase tracking-widest hover:underline"
                        >
                          Añadir la primera
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-4">
                        {categories.map((task, idx) => (
                          <motion.div
                            key={task.id}
                            className="relative group"
                          >
                            <motion.button
                              whileTap={{ scale: 0.96 }}
                              onClick={() => startTimer(task.id)}
                              className="w-full p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-blue-500/40 transition-all text-left flex flex-col gap-2 group ring-1 ring-white/5"
                            >
                              <span className="text-[10px] uppercase tracking-widest font-bold" style={{ color: task.color }}>Tarea 0{idx + 1}</span>
                              <span className="text-lg font-medium text-white group-hover:text-blue-400 transition-colors truncate w-full">{task.name}</span>
                              <div className="flex items-center gap-1.5 mt-1 opacity-60">
                                <Clock className="w-3 h-3" />
                                <span className="text-[10px] font-mono">
                                  {formatDuration(logs.filter(l => l.taskId === task.id).reduce((a, b) => a + b.durationSeconds, 0))}
                                </span>
                              </div>
                            </motion.button>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteCategory(task.id);
                              }}
                              className="absolute top-2 right-2 p-1.5 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all text-gray-600 active:scale-90"
                              aria-label={`Eliminar categoría ${task.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </motion.div>
                        ))}
                      </div>
                    )}

                    {/* Stats Summary Panel */}
                    <div className="p-6 bg-gradient-to-br from-blue-500/10 to-purple-500/10 rounded-3xl border border-white/10 space-y-6">
                      <h3 className="text-xs font-bold text-blue-400 uppercase tracking-widest flex items-center gap-2">
                         <Zap className="w-3 h-3" /> Estado del Núcleo
                      </h3>
                      <div className="grid grid-cols-2 gap-6">
                         <div>
                           <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Total Hoy</p>
                           <p className="text-xl font-bold text-white">{formatDuration(stats.today)}</p>
                         </div>
                         <div>
                           <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Esta Semana</p>
                           <p className="text-xl font-bold text-white">{formatDuration(stats.week)}</p>
                         </div>
                         <div>
                           <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Este Mes</p>
                           <p className="text-xl font-bold text-white">{formatDuration(stats.month)}</p>
                         </div>
                         <div>
                           <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">General</p>
                           <p className="text-xl font-bold text-white">{formatDuration(stats.total)}</p>
                         </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : view === 'history' ? (
              <motion.div
                key="history-view"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-8"
              >
                <div className="space-y-1">
                  <h2 className="text-2xl font-bold text-white tracking-tight">Historial</h2>
                  <p className="text-sm text-gray-400">Panel de actividad temporal.</p>
                </div>

                {logs.length === 0 ? (
                  <div className="text-center py-16 bg-white/5 rounded-[40px] border border-white/10 border-dashed">
                    <HistoryIcon className="w-10 h-10 text-white/10 mx-auto mb-4" />
                    <p className="text-sm text-gray-500 italic">No se han detectado eventos.</p>
                  </div>
                ) : (
                  Object.entries(groupLogsByDate()).map(([date, dateLogs]) => (
                    <div key={date} className="space-y-4">
                      <div className="flex items-center justify-between sticky top-0 bg-[#050507]/80 backdrop-blur-md py-2 z-10 border-b border-white/5">
                         <div className="flex items-center gap-2">
                           <Calendar className="w-3.5 h-3.5 text-blue-400" />
                           <h3 className="text-[10px] font-bold text-gray-300 uppercase tracking-[0.2em]">
                             {format(new Date(date + 'T00:00:00'), "d MMM yyyy", { locale: es })}
                           </h3>
                         </div>
                         <span className="text-[10px] font-mono font-bold text-blue-400">
                           {formatDuration(dateLogs.reduce((acc, l) => acc + l.durationSeconds, 0))}
                         </span>
                      </div>
                      <div className="space-y-3">
                        {dateLogs.map((log) => {
                          const task = categories.find(t => t.id === log.taskId);
                          return (
                            <div 
                              key={log.id} 
                              className="group p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors flex justify-between items-center"
                            >
                              <div className="flex items-center gap-4">
                                <div 
                                  className="w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]" 
                                  style={{ backgroundColor: task?.color || '#333' }} 
                                />
                                <div>
                                  <p className="text-sm font-medium text-white">{task?.name || 'Categoría eliminada'}</p>
                                  <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
                                     {log.createdAt?.toDate ? format(log.createdAt.toDate(), 'HH:mm:ss') : '-'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-4">
                                <p className="text-sm font-mono font-bold text-blue-400">
                                  +{formatDuration(log.durationSeconds)}
                                </p>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteLog(log.id);
                                  }}
                                  className="p-1.5 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all text-gray-600 active:scale-90"
                                  aria-label="Eliminar registro"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </motion.div>
            ) : (
                <motion.div
                  key="settings-view"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                  className="space-y-10"
                >
                  <div className="space-y-1">
                    <h2 className="text-2xl font-bold text-white tracking-tight">Ajustes</h2>
                    <p className="text-sm text-gray-400">Gestión de identidad y persistencia.</p>
                  </div>

                  {/* User Profile Info */}
                  <div className="bg-white/5 border border-white/10 rounded-[32px] p-8 text-center space-y-4">
                    <div className="flex justify-center">
                       {user?.photoURL ? (
                         <div className="relative">
                            <img src={user.photoURL} className="w-20 h-20 rounded-full border-2 border-blue-500 shadow-xl" alt="Profile" />
                            <div className="absolute -bottom-1 -right-1 bg-green-500 w-5 h-5 rounded-full border-2 border-[#050507]" />
                         </div>
                       ) : (
                         <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center border border-white/10">
                            <UserIcon className="w-8 h-8 text-gray-400" />
                         </div>
                       )}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">{user?.displayName}</h3>
                      <p className="text-xs text-gray-500">{user?.email}</p>
                    </div>
                  </div>

                  {/* User Settings */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-blue-400 uppercase tracking-widest pl-2 flex items-center gap-2">
                      <Settings className="w-3 h-3" /> Configuración de Núcleo
                    </h3>
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-6">
                       <div className="space-y-3">
                          <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest block">Meta Diaria (Horas)</label>
                          <div className="flex items-center gap-4">
                             <input 
                               type="range" 
                               min="1" 
                               max="16" 
                               value={dailyGoalHours}
                               onChange={(e) => updateDailyGoal(parseInt(e.target.value))}
                               className="flex-1 h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-blue-500"
                             />
                             <span className="text-lg font-mono font-bold text-white w-10 text-right">{dailyGoalHours}h</span>
                          </div>
                       </div>

                       <div className="pt-4 border-t border-white/5">
                          <button
                            onClick={exportToCSV}
                            disabled={isExporting || logs.length === 0}
                            className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl text-xs font-bold uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-3"
                          >
                            <Download className="w-4 h-4 text-blue-400" />
                            {isExporting ? 'Generando...' : 'Exportar Datos (CSV)'}
                          </button>
                       </div>
                    </div>
                  </div>

                  {/* Danger Zone */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-red-500 uppercase tracking-widest pl-2">Zona de Riesgo</h3>
                    <div className="bg-red-500/5 border border-red-500/20 rounded-3xl p-6 space-y-4">
                       <p className="text-xs text-red-400 leading-relaxed">
                         Si decides eliminar tu cuenta, todos tus registros de tiempo y categorías personalizadas se borrarán de forma irreversible de nuestros servidores.
                       </p>
                       <button
                         onClick={deleteAccountData}
                         className="w-full py-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-2xl text-xs font-bold uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-3"
                       >
                         <Trash2 className="w-4 h-4" />
                         Borrar Cuenta y Datos
                       </button>
                    </div>
                  </div>

                  <div className="text-center">
                     <button 
                       onClick={() => setShowPrivacy(true)}
                       className="text-xs text-gray-500 hover:text-blue-400 transition-colors underline underline-offset-4"
                     >
                       Revisar Política de Privacidad
                     </button>
                  </div>
                </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Bottom Navigation */}
        <nav className="absolute bottom-0 left-0 right-0 p-4 bg-[#050507]/90 backdrop-blur-3xl border-t border-white/10 z-20 pb-10">
          <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-2xl max-w-sm mx-auto">
            <button
              onClick={() => setView('timer')}
              className={cn(
                "flex-1 flex flex-col items-center gap-1 py-3 rounded-xl transition-all outline-none",
                view === 'timer' ? "bg-white/10 text-white shadow-lg" : "text-gray-500 hover:text-gray-300"
              )}
            >
              <Clock className={cn("w-4 h-4", view === 'timer' ? "text-blue-400" : "text-gray-500")} />
              <span className="text-[8px] uppercase tracking-widest font-bold">Reloj</span>
            </button>
            <button
              onClick={() => setView('dashboard')}
              className={cn(
                "flex-1 flex flex-col items-center gap-1 py-3 rounded-xl transition-all outline-none",
                view === 'dashboard' ? "bg-white/10 text-white shadow-lg" : "text-gray-500 hover:text-gray-300"
              )}
            >
              <BarChart2 className={cn("w-4 h-4", view === 'dashboard' ? "text-blue-400" : "text-gray-500")} />
              <span className="text-[8px] uppercase tracking-widest font-bold">Análisis</span>
            </button>
            <button
              onClick={() => setView('history')}
              className={cn(
                "flex-1 flex flex-col items-center gap-1 py-3 rounded-xl transition-all outline-none",
                view === 'history' ? "bg-white/10 text-white shadow-lg" : "text-gray-500 hover:text-gray-300"
              )}
            >
              <HistoryIcon className={cn("w-4 h-4", view === 'history' ? "text-blue-400" : "text-gray-500")} />
              <span className="text-[8px] uppercase tracking-widest font-bold">Bitácora</span>
            </button>
          </div>
        </nav>
        
        {/* Aesthetic footer detail */}
        <div className="absolute bottom-1 w-full text-center py-2 pointer-events-none">
           <button 
             onClick={() => setShowPrivacy(true)}
             className="text-[9px] uppercase tracking-[0.5em] text-white/10 font-bold hover:text-white/30 transition-colors pointer-events-auto"
           >
             PRIVACY POLICY
           </button>
        </div>

        <AnimatePresence>
          {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
        </AnimatePresence>
      </div>
    </div>
  );
}
