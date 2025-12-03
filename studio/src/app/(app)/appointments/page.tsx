'use client';

import { useMemo, useState, useEffect } from 'react';
import { collection, query, where, doc } from 'firebase/firestore';
import { useFirestore, useCollection, WithId, useUser } from '@/firebase';
import { ChevronLeft, ChevronRight, PlusCircle } from 'lucide-react';
import { add, format, startOfMonth, endOfMonth, eachDayOfInterval, isWithinInterval, getDay, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AppointmentForm } from './appointment-form';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';


type Appointment = {
  title: string;
  description?: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  relatedLeadId?: string;
  leadType?: 'seller' | 'buyer';
};

type AppointmentDocument = WithId<Appointment>;

export default function AppointmentsPage() {
  const firestore = useFirestore();
  const { user } = useUser();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [today, setToday] = useState<Date | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentDocument | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<AppointmentDocument | null>(null);


  useEffect(() => {
    // Set the date on the client-side only to avoid hydration mismatch
    setToday(new Date());
  }, []);


  const firstDayCurrentMonth = startOfMonth(currentMonth);
  const lastDayCurrentMonth = endOfMonth(currentMonth);

  // Query for appointments in the visible month range
  const appointmentsQuery = useMemo(() => {
    if (!firestore || !user) return null;
    const start = format(startOfWeek(firstDayCurrentMonth), "yyyy-MM-dd'T'00:00:00");
    const end = format(endOfWeek(lastDayCurrentMonth), "yyyy-MM-dd'T'23:59:59");
    
    return query(
      collection(firestore, 'appointments'),
      where('startTime', '>=', start),
      where('startTime', '<=', end)
    );
  }, [firestore, user, firstDayCurrentMonth, lastDayCurrentMonth]);

  const { data: appointments, isLoading } = useCollection<AppointmentDocument>(appointmentsQuery);
  
  const appointmentsByDate = useMemo(() => {
    const map = new Map<string, AppointmentDocument[]>();
    if (!appointments) return map;

    appointments.forEach(appointment => {
      try {
          const date = format(parseISO(appointment.startTime), 'yyyy-MM-dd');
          if (!map.has(date)) {
              map.set(date, []);
          }
          map.get(date)?.push(appointment);
      } catch(e) {
          console.error("Invalid appointment date", appointment.startTime);
      }
    });
    return map;
  }, [appointments]);
  
  const todaysAppointments = useMemo(() => {
    if (!today) return [];
    return appointmentsByDate.get(format(today, 'yyyy-MM-dd')) || [];
  }, [today, appointmentsByDate]);


  const nextMonth = () => setCurrentMonth(add(currentMonth, { months: 1 }));
  const prevMonth = () => setCurrentMonth(add(currentMonth, { months: -1 }));

  const daysInMonth = eachDayOfInterval({
    start: startOfWeek(firstDayCurrentMonth),
    end: endOfWeek(lastDayCurrentMonth),
  });
  
  const colStartClasses = [
    '', 'col-start-2', 'col-start-3', 'col-start-4', 'col-start-5', 'col-start-6', 'col-start-7'
  ];
  
  const handleNewAppointmentClick = () => {
    setSelectedAppointment(null);
    setShowFormModal(true);
  };
  
  const handleEditAppointment = (appointment: AppointmentDocument) => {
    setSelectedAppointment(appointment);
    setShowFormModal(true);
  }

  const handleDeleteAppointment = (appointment: AppointmentDocument) => {
    setShowDeleteConfirm(appointment);
  };

  const confirmDelete = () => {
    if (showDeleteConfirm && firestore) {
      const docRef = doc(firestore, 'appointments', showDeleteConfirm.id);
      deleteDocumentNonBlocking(docRef);
      setShowDeleteConfirm(null);
    }
  };

  const getLeadLink = (leadType?: 'seller' | 'buyer') => {
    if (leadType === 'seller') return '/sales';
    if (leadType === 'buyer') return '/buyers';
    return '#';
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
            <div>
                <CardTitle>Today's Agenda</CardTitle>
                <CardDescription>{today ? format(today, "EEEE, MMMM d, yyyy") : "Loading..."}</CardDescription>
            </div>
             <Button onClick={handleNewAppointmentClick}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Create Appointment
            </Button>
        </CardHeader>
        <CardContent>
            {isLoading || !today ? <p>Loading appointments...</p> : todaysAppointments.length === 0 ? (
                <p>No appointments scheduled for today.</p>
            ) : (
                <div className="space-y-4">
                    {todaysAppointments.sort((a,b) => parseISO(a.startTime).getTime() - parseISO(b.startTime).getTime()).map(appt => (
                        <div key={appt.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                            <div>
                                <p className="font-semibold">{appt.title}</p>
                                {appt.description && <p className="text-sm text-muted-foreground">{appt.description}</p>}
                            </div>
                            <div className='text-right'>
                                <p className="font-mono text-sm">{format(parseISO(appt.startTime), 'h:mm a')}</p>
                                {appt.relatedLeadId ? (
                                    <Link href={getLeadLink(appt.leadType)} passHref>
                                        <Button variant="link" className="p-0 h-auto">View Lead</Button>
                                    </Link>
                                ) : (
                                    <Button variant="link" className="p-0 h-auto" onClick={() => handleEditAppointment(appt)}>View/Edit</Button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className='flex items-center gap-2'>
            <Button variant="outline" size="icon" onClick={prevMonth} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
            </Button>
             <h2 className="font-semibold text-xl w-32 text-center">{format(currentMonth, 'MMMM yyyy')}</h2>
            <Button variant="outline" size="icon" onClick={nextMonth} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button variant="outline" onClick={() => setCurrentMonth(new Date())}>Today</Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 text-xs font-semibold text-center text-muted-foreground">
            <div>SUN</div><div>MON</div><div>TUE</div><div>WED</div><div>THU</div><div>FRI</div><div>SAT</div>
          </div>
          <div className="grid grid-cols-7 gap-px mt-2 bg-border border-l border-t rounded-lg overflow-hidden">
            {daysInMonth.map((day, dayIdx) => (
              <div
                key={day.toString()}
                className={cn(
                  dayIdx === 0 && colStartClasses[getDay(day)],
                  'relative bg-background p-2 min-h-[120px] border-r border-b',
                   !isWithinInterval(day, { start: firstDayCurrentMonth, end: lastDayCurrentMonth }) && 'bg-muted/50'
                )}
              >
                <time
                  dateTime={format(day, 'yyyy-MM-dd')}
                  className={cn(
                    'flex items-center justify-center rounded-full h-6 w-6 text-sm',
                    today && format(day, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd') && 'bg-primary text-primary-foreground',
                     !isWithinInterval(day, { start: firstDayCurrentMonth, end: lastDayCurrentMonth }) && 'text-muted-foreground'
                  )}
                >
                  {format(day, 'd')}
                </time>
                 <div className="mt-1 space-y-1">
                  {(appointmentsByDate.get(format(day, 'yyyy-MM-dd')) || []).sort((a,b) => parseISO(a.startTime).getTime() - parseISO(b.startTime).getTime()).map(appt => (
                     <div key={appt.id} onClick={() => handleEditAppointment(appt)} className="p-1.5 text-xs bg-secondary text-secondary-foreground rounded-md hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer">
                        <p className="font-semibold truncate">{appt.title}</p>
                        <p className="font-mono text-[10px]">{format(parseISO(appt.startTime), 'h:mm a')}</p>
                    </div>
                  ))}
                 </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <Dialog open={showFormModal} onOpenChange={setShowFormModal}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{selectedAppointment ? 'Edit Appointment' : 'Create New Appointment'}</DialogTitle>
                <DialogDescription>
                    {selectedAppointment ? 'Update the details for this appointment.' : 'Fill out the form to schedule a new appointment.'}
                </DialogDescription>
            </DialogHeader>
             <AppointmentForm 
                initialData={selectedAppointment || undefined} 
                onSubmitSuccess={() => setShowFormModal(false)} 
                onDelete={() => selectedAppointment && handleDeleteAppointment(selectedAppointment)}
             />
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!showDeleteConfirm} onOpenChange={(open) => !open && setShowDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the appointment "{showDeleteConfirm?.title}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
