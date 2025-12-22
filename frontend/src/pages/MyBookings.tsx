import { useState, useEffect } from 'react';
import { Calendar, MapPin, Users, Ticket, AlertCircle } from 'lucide-react';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface Booking {
  _id: string;
  event: {
    _id: string;
    title: string;
    description: string;
    date: string;
    venue: string;
    seats: number;
  } | null; // Event can be null if deleted
  bookedAt: string;
  qrCode?: string;
}

const MyBookings = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    try {
      const response = await api.get('/api/events/bookings/me');
      setBookings(response.data);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load bookings',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
        <div className="mb-8 animate-fade-in">
          <h1 className="text-4xl font-bold mb-2">My Bookings</h1>
          <p className="text-muted-foreground">View your digital tickets and manage bookings</p>
        </div>

        {bookings.length === 0 ? (
          <Card className="text-center py-12 animate-fade-in">
            <CardContent>
              <Calendar className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No bookings yet</h3>
              <p className="text-muted-foreground">
                Start exploring events and book your first one!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4 animate-fade-in">
            {bookings.map((booking) => {
              // --- SAFETY CHECK: Handle Deleted Events ---
              if (!booking.event) {
                return (
                  <Card key={booking._id} className="opacity-60 bg-muted/50">
                    <CardHeader>
                      <div className="flex justify-between items-center">
                        <CardTitle className="text-xl text-muted-foreground flex items-center gap-2">
                          <AlertCircle className="h-5 w-5" />
                          Event Deleted
                        </CardTitle>
                        <Badge variant="destructive">Invalid</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm">This event has been removed by the organizer.</p>
                      <p className="text-xs text-muted-foreground mt-2">Booking ID: {booking._id}</p>
                    </CardContent>
                  </Card>
                );
              }

              return (
                <Card key={booking._id} className="overflow-hidden">
                  <CardHeader className="bg-secondary/10 pb-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-2xl mb-1">{booking.event.title}</CardTitle>
                        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                          Confirmed Ticket
                        </Badge>
                      </div>
                      
                      {/* --- QR CODE BUTTON --- */}
                      {booking.qrCode && (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="default" size="sm" className="gap-2">
                              <Ticket className="h-4 w-4" />
                              View Ticket
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-md bg-white">
                            <DialogHeader>
                              <DialogTitle className="text-center text-black">Digital Ticket</DialogTitle>
                            </DialogHeader>
                            <div className="flex flex-col items-center justify-center p-6 space-y-4">
                              <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg bg-white">
                                <img 
                                  src={booking.qrCode} 
                                  alt="Event Ticket QR" 
                                  className="w-48 h-48 object-contain" 
                                />
                              </div>
                              <div className="text-center space-y-1 text-black">
                                <p className="font-bold text-lg">{booking.event.title}</p>
                                <p className="text-sm text-gray-500">Scan at venue for entry</p>
                                <p className="text-xs text-gray-400 font-mono mt-2">{booking._id}</p>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <p className="text-muted-foreground">{booking.event.description}</p>
                        <div className="flex flex-col space-y-2">
                          <div className="flex items-center space-x-2 text-sm">
                            <Calendar className="h-4 w-4 text-primary" />
                            <span className="font-medium">Date:</span>
                            <span>{formatDate(booking.event.date)}</span>
                          </div>
                          <div className="flex items-center space-x-2 text-sm">
                            <MapPin className="h-4 w-4 text-primary" />
                            <span className="font-medium">Venue:</span>
                            <span>{booking.event.venue}</span>
                          </div>
                          <div className="flex items-center space-x-2 text-sm">
                            <Users className="h-4 w-4 text-primary" />
                            <span className="font-medium">Booked on:</span>
                            <span>{formatDate(booking.bookedAt)}</span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Mini Preview on Card */}
                      {booking.qrCode && (
                        <div className="hidden md:flex justify-end items-center">
                          <div className="bg-white p-2 rounded-lg border shadow-sm">
                             <img 
                                src={booking.qrCode} 
                                alt="QR Preview" 
                                className="w-24 h-24 object-contain opacity-90" 
                             />
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyBookings;