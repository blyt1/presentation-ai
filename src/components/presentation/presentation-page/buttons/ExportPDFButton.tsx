// components/export-pdf-button.tsx
"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { usePresentationState } from "@/states/presentation-state";
import { FileText } from "lucide-react";
import { useState } from "react";

interface ExportPDFButtonProps {
  presentationId: string;
  fileName?: string;
}

export function ExportPDFButton({
  presentationId,
  fileName = "presentation",
}: ExportPDFButtonProps) {
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const { toast } = useToast();
  const slides = usePresentationState((s) => s.slides);
  const presentationTitle = usePresentationState(
    (s) => s.currentPresentationTitle,
  );

  const handleExport = async () => {
    try {
      setIsExporting(true);

      // Dynamically import libraries
      const { default: html2canvas } = await import("html2canvas-pro");
      const { PDFDocument } = await import("pdf-lib");

      // Create a new PDF document
      const pdfDoc = await PDFDocument.create();

      // Standard 16:9 presentation dimensions in points (72 points per inch)
      // Using 10 x 5.625 inches (720 x 405 points) for good quality
      const slideWidth = 960;
      const slideHeight = 540;

      // Capture each slide
      for (let i = 0; i < slides.length; i++) {
        // Find the slide container - trying multiple selectors
        let slideElement = document.querySelector(
          `.slide-container-${i}`,
        ) as HTMLElement;

        if (!slideElement) {
          slideElement = document.querySelector(
            `.slide-wrapper-${i} [data-slide-content="true"]`,
          ) as HTMLElement;
        }

        if (!slideElement) {
          slideElement = document.querySelector(
            `.slide-wrapper-${i} .presentation-slide`,
          ) as HTMLElement;
        }

        if (!slideElement) {
          console.warn(`Could not find slide element for slide ${i}`);
          continue;
        }

        // Add a small delay to ensure fonts and images are loaded
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Capture the slide as canvas
        const canvas = await html2canvas(slideElement, {
          scale: 2, // Higher resolution
          useCORS: true,
          allowTaint: true,
          backgroundColor: null,
          logging: false,
          onclone: (clonedDoc) => {
            // Ensure all fonts are loaded in the cloned document
            const clonedElement = clonedDoc.querySelector(
              `.slide-container-${i}`,
            ) as HTMLElement;
            if (clonedElement) {
              clonedElement.style.transform = "none";
            }
          },
        });

        // Convert canvas to PNG data
        const imgData = canvas.toDataURL("image/png");
        const imgBytes = Uint8Array.from(
          atob(imgData.split(",")[1]!),
          (c) => c.charCodeAt(0),
        );

        // Embed the image in the PDF
        const image = await pdfDoc.embedPng(imgBytes);

        // Add a new page with the slide dimensions
        const page = pdfDoc.addPage([slideWidth, slideHeight]);

        // Get image dimensions and scale to fit the page
        const { width, height } = image.scale(1);
        const scale = Math.min(slideWidth / width, slideHeight / height);

        // Center the image on the page
        const scaledWidth = width * scale;
        const scaledHeight = height * scale;
        const x = (slideWidth - scaledWidth) / 2;
        const y = (slideHeight - scaledHeight) / 2;

        page.drawImage(image, {
          x,
          y,
          width: scaledWidth,
          height: scaledHeight,
        });
      }

      // Generate the PDF
      const pdfBytes = await pdfDoc.save();

      // Create a blob and trigger download
      const blob = new Blob([new Uint8Array(pdfBytes)], {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${presentationTitle || fileName}.pdf`;
      document.body.appendChild(link);
      link.click();

      // Clean up
      URL.revokeObjectURL(url);
      document.body.removeChild(link);

      toast({
        title: "Export Successful",
        description: "Your presentation has been exported to PDF successfully.",
        variant: "default",
      });

      setIsExportDialogOpen(false);
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "There was an error exporting your presentation to PDF.",
        variant: "destructive",
      });
      console.error("PDF Export error:", error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={isExportDialogOpen} onOpenChange={setIsExportDialogOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground"
        >
          <FileText className="mr-1 h-4 w-4" />
          Export to PDF
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export to PDF</DialogTitle>
          <DialogDescription>
            Export your presentation as a PDF document.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground">
            This will export your current presentation as a PDF file, capturing
            each slide exactly as it appears on screen.
          </p>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setIsExportDialogOpen(false)}
            disabled={isExporting}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleExport} disabled={isExporting}>
            {isExporting ? "Exporting..." : "Export to PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

