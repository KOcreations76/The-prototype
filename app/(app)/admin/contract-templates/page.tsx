"use client";

import { useState } from 'react';
import { collection, doc } from 'firebase/firestore';

import { initializeFirebase } from '@/firebase/config';
import { useCollection } from '@/firebase/firestore/use-collection';
import type { WithId } from '@/firebase/firestore/use-collection';

import {
  deleteDocumentNonBlocking,
  setDocumentNonBlocking,
} from '@/firebase/non-blocking-updates';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { MoreHorizontal, Trash2, Edit, PlusCircle, Download } from 'lucide-react';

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

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

import { ContractTemplateForm } from './contract-template-form';

// -------------------- Types --------------------
type ContractTemplate = {
  title: string;
  content: string;
  createdAt: string;
};

type ContractTemplateDocument = WithId<ContractTemplate>;

// -------------------- Component --------------------
export default function ContractTemplatesPage() {
  const { firestore } = initializeFirebase();

  const templatesCol = collection(firestore, 'contract_templates');
  const { data: templates, isLoading } = useCollection<ContractTemplateDocument>(templatesCol);

  const [showFormModal, setShowFormModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<ContractTemplateDocument | null>(null);

  const handleNewTemplateClick = () => {
    setSelectedTemplate(null);
    setShowFormModal(true);
  };

  const handleEditClick = (template: ContractTemplateDocument) => {
    setSelectedTemplate(template);
    setShowFormModal(true);
  };

  const handleDeleteClick = (template: ContractTemplateDocument) => {
    setSelectedTemplate(template);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (selectedTemplate) {
      const ref = doc(firestore, 'contract_templates', selectedTemplate.id);
      deleteDocumentNonBlocking(ref);
      setShowDeleteConfirm(false);
      setSelectedTemplate(null);
    }
  };

  const handleDownload = (template: ContractTemplateDocument) => {
    if (!template.content) return;

    const blob = new Blob([template.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `Template - ${template.title}.txt`;

    document.body.appendChild(a);
    a.click();

    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const onFormSubmitSuccess = () => {
    setShowFormModal(false);
    setSelectedTemplate(null);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Contract Templates</CardTitle>
              <CardDescription>Create, manage, and reuse contract templates for your deals.</CardDescription>
            </div>

            <Button onClick={handleNewTemplateClick}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Create Template
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center">Loading templates...</TableCell>
                  </TableRow>
                ) : templates?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center">No contract templates found.</TableCell>
                  </TableRow>
                ) : (
                  templates?.map((template) => (
                    <TableRow key={template.id}>
                      <TableCell className="font-medium">{template.title}</TableCell>
                      <TableCell>{new Date(template.createdAt).toLocaleDateString()}</TableCell>

                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>

                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEditClick(template)}>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>

                            <DropdownMenuItem onClick={() => handleDownload(template)}>
                              <Download className="mr-2 h-4 w-4" /> Download
                            </DropdownMenuItem>

                            <DropdownMenuItem onClick={() => handleDeleteClick(template)} className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create/Edit Modal */}
      <Dialog open={showFormModal} onOpenChange={setShowFormModal}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedTemplate ? 'Edit Contract Template' : 'Create New Contract Template'}</DialogTitle>
            <DialogDescription>
              {selectedTemplate ? 'Update this template.' : 'Fill out the form to add a new reusable contract.'}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 max-h-[70vh] overflow-y-auto">
            <ContractTemplateForm
              initialData={selectedTemplate || undefined}
              onSubmitSuccess={onFormSubmitSuccess}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete "{selectedTemplate?.title}".
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

