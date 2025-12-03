'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Save, Upload } from 'lucide-react';

const formSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  content: z.string().min(1, 'Contract content is required'),
});

type ContractTemplateFormValues = z.infer<typeof formSchema>;

interface ContractTemplateFormProps {
  initialData?: Partial<ContractTemplateFormValues> & { id?: string };
  onSubmitSuccess: () => void;
}

export function ContractTemplateForm({ initialData, onSubmitSuccess }: ContractTemplateFormProps) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<ContractTemplateFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData || {
      title: '',
      content: '',
    },
  });

  useEffect(() => {
    if (initialData) {
      form.reset(initialData);
    }
  }, [initialData, form]);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Check if the file is a plain text file
    if (!['text/plain', 'text/markdown'].includes(file.type) && !file.name.endsWith('.txt') && !file.name.endsWith('.md')) {
        toast({
            variant: 'destructive',
            title: 'Invalid File Type',
            description: 'Please upload a plain text file (.txt, .md). PDFs are not supported.',
        });
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      form.setValue('content', text);
      // Set title based on filename, removing extension
      form.setValue('title', file.name.replace(/\.[^/.]+$/, ""));
      toast({
        title: 'File Loaded',
        description: `"${file.name}" has been loaded into the editor.`,
      });
    };
    reader.onerror = () => {
        toast({
            variant: 'destructive',
            title: 'Error reading file',
            description: 'Could not read the selected file.',
        });
    }
    reader.readAsText(file);
  };

  async function onSubmit(values: ContractTemplateFormValues) {
    if (!firestore) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not connect to the database. Please try again later.',
      });
      return;
    }

    const templatesCol = collection(firestore, 'contract_templates');

    if (initialData?.id) {
      const docRef = doc(templatesCol, initialData.id);
      const updatedData = { ...values, updatedAt: new Date().toISOString() };
      setDocumentNonBlocking(docRef, updatedData, { merge: true });
      toast({ title: 'Success!', description: 'Contract template updated successfully!' });
    } else {
      const newTemplateData = { ...values, createdAt: new Date().toISOString() };
      addDocumentNonBlocking(templatesCol, newTemplateData);
      toast({ title: 'Success!', description: 'Contract template created successfully!' });
    }

    onSubmitSuccess();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div>
            <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
            >
                <Upload className="mr-2 h-4 w-4" />
                Upload from Plain Text File
            </Button>
            <p className="text-xs text-muted-foreground mt-2">
                Upload a plain text file (.txt, .md) to populate the content. PDFs are not supported.
            </p>
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={handleFileSelect}
            />
        </div>
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Template Title</FormLabel>
              <FormControl>
                <Input placeholder="e.g., Standard Purchase Agreement" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contract Content</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Paste or write your full contract text here. You can use placeholders like {{{sellerName}}} or {{{purchasePrice}}} which will be filled in automatically."
                  className="min-h-[300px] font-mono text-xs"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end">
          <Button type="submit" size="lg">
            <Save className="mr-2 h-4 w-4" />
            {initialData?.id ? 'Update Template' : 'Save Template'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
