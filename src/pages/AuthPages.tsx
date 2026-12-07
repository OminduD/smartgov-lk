import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Separator } from '@/src/components/ui/primitives';
import { useAppState } from '@/src/features/store/AppStateContext';

const LoginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

const RegisterSchema = z.object({
  name: z.string().min(2, 'Enter your full name.'),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

type LoginValues = z.infer<typeof LoginSchema>;
type RegisterValues = z.infer<typeof RegisterSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { signInMock } = useAppState();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(LoginSchema),
  });

  const onSubmit = (values: LoginValues) => {
    signInMock({
      name: values.email.split('@')[0] || 'Citizen User',
      email: values.email,
      provider: 'email',
    });
    toast.success('Signed in (Phase 1 demonstration mode).');
    navigate('/dashboard');
  };

  const handleGoogleDemo = () => {
    signInMock({
      name: 'Nimal Perera',
      email: 'nimal.perera@example.lk',
      provider: 'google',
    });
    toast.success('Signed in with demonstration Google account.');
    navigate('/dashboard');
  };

  const handleGuest = () => {
    signInMock({
      name: 'Guest Citizen',
      email: 'guest@civicready.local',
      provider: 'guest',
    });
    navigate('/services');
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Sign in to CivicReady</CardTitle>
            <CardDescription>
              Demonstration authentication interface (Phase 2 connects Firebase Auth).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Button variant="outline" className="w-full" onClick={handleGoogleDemo}>
              Continue with Google (Demo)
            </Button>

            <div className="relative flex items-center justify-center">
              <Separator className="w-full" />
              <span className="bg-white px-2 text-xs text-neutral-500 dark:bg-neutral-900 dark:text-neutral-400">
                or email
              </span>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Email address
                </label>
                <Input id="login-email" type="email" placeholder="citizen@example.lk" {...register('email')} />
                {errors.email && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Password
                </label>
                <Input id="login-password" type="password" placeholder="••••••" {...register('password')} />
                {errors.password && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full">
                Sign In
              </Button>
            </form>

            <Button variant="ghost" className="w-full" onClick={handleGuest}>
              Continue as Guest for Public Service Exploration
            </Button>

            <p className="text-center text-xs text-neutral-600 dark:text-neutral-400">
              Need an account?{' '}
              <Link to="/register" className="font-medium text-brand-700 hover:underline dark:text-brand-400">
                Create account
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { signInMock } = useAppState();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(RegisterSchema),
  });

  const onSubmit = (values: RegisterValues) => {
    signInMock({
      name: values.name,
      email: values.email,
      provider: 'email',
    });
    toast.success('Account created (Phase 1 demonstration mode).');
    navigate('/dashboard');
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Create a Citizen Account</CardTitle>
            <CardDescription>
              Save preparation checklists and readiness assessments across sessions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reg-name" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Display name
                </label>
                <Input id="reg-name" placeholder="Nimal Perera" {...register('name')} />
                {errors.name && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Email address
                </label>
                <Input id="reg-email" type="email" placeholder="citizen@example.lk" {...register('email')} />
                {errors.email && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Password
                </label>
                <Input id="reg-password" type="password" placeholder="••••••" {...register('password')} />
                {errors.password && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full">
                Create Account
              </Button>
            </form>

            <p className="text-center text-xs text-neutral-600 dark:text-neutral-400">
              Already registered?{' '}
              <Link to="/login" className="font-medium text-brand-700 hover:underline dark:text-brand-400">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
