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

      // Fixed canvas dimensions for consistent aspect ratio (16:9)
      // Using higher resolution for better text quality
      const canvasWidth = 1920;
      const canvasHeight = 1080;

      // Ensure all fonts are loaded before starting
      await document.fonts.ready;

      // Capture each slide
      for (let i = 0; i < slides.length; i++) {
        // Find the presentation slide element (the actual content)
        let slideElement = document.querySelector(
          `.slide-wrapper-${i} [data-slide-content="true"]`,
        ) as HTMLElement;

        if (!slideElement) {
          slideElement = document.querySelector(
            `.slide-wrapper-${i} .presentation-slide`,
          ) as HTMLElement;
        }

        if (!slideElement) {
          console.warn(`Could not find slide element for slide ${i}`);
          continue;
        }

        // Get the original dimensions and styles
        const originalWidth = slideElement.offsetWidth;
        const originalHeight = slideElement.offsetHeight;

        // Add a delay to ensure images and fonts are fully loaded
        await new Promise((resolve) => setTimeout(resolve, 150));

        // Capture the slide as canvas with fixed dimensions
        const canvas = await html2canvas(slideElement, {
          scale: 3, // Higher scale for better text quality
          width: originalWidth,
          height: originalHeight,
          useCORS: true,
          allowTaint: true,
          backgroundColor: null,
          logging: false,
          windowWidth: canvasWidth,
          windowHeight: canvasHeight,
          onclone: (clonedDoc, clonedElement) => {
            // Reset any transforms that might affect rendering
            clonedElement.style.transform = "none";
            clonedElement.style.transition = "none";
            
            // Ensure text renders crisply
            (clonedElement.style as any).webkitFontSmoothing = "antialiased";
            (clonedElement.style as any).fontSmooth = "always";
            
            // Fix gradient text rendering - replace with solid colors
            const headingElements = clonedElement.querySelectorAll(
              ".presentation-heading, h1, h2, h3, h4, h5, h6",
            );
            headingElements.forEach((heading) => {
              const el = heading as HTMLElement;
              // Remove gradient background and transparency
              el.style.background = "none";
              el.style.backgroundImage = "none";
              (el.style as any).webkitBackgroundClip = "unset";
              (el.style as any).backgroundClip = "unset";
              (el.style as any).webkitTextFillColor = "unset";
              
              // Set solid color - use primary color from CSS variable or default
              const primaryColor =
                getComputedStyle(el)
                  .getPropertyValue("--presentation-primary")
                  .trim() || "#3b82f6";
              el.style.color = primaryColor;
            });
            
            // Force font loading in cloned document
            const allTextElements = clonedElement.querySelectorAll("*");
            allTextElements.forEach((el) => {
              const element = el as HTMLElement;
              const computedStyle = window.getComputedStyle(element);
              // Trigger font loading by accessing font properties
              element.style.fontFamily = computedStyle.fontFamily;
              element.style.fontSize = computedStyle.fontSize;
              element.style.fontWeight = computedStyle.fontWeight;
            });
          },
        });

        // Create a temporary canvas with fixed 16:9 aspect ratio
        const fixedCanvas = document.createElement("canvas");
        fixedCanvas.width = canvasWidth;
        fixedCanvas.height = canvasHeight;
        const ctx = fixedCanvas.getContext("2d");

        if (ctx) {
          // Calculate scaling to fill the fixed canvas while maintaining aspect ratio
          const scaleX = canvasWidth / canvas.width;
          const scaleY = canvasHeight / canvas.height;
          const scale = Math.max(scaleX, scaleY); // Use max to fill completely

          const scaledWidth = canvas.width * scale;
          const scaledHeight = canvas.height * scale;

          // Center the image
          const x = (canvasWidth - scaledWidth) / 2;
          const y = (canvasHeight - scaledHeight) / 2;

          // Fill background with white (or transparent if slide has transparency)
          const bgColor =
            slideElement.style.backgroundColor || "rgb(255, 255, 255)";
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);

          // Draw the captured slide centered on the fixed canvas
          ctx.drawImage(canvas, x, y, scaledWidth, scaledHeight);
        }

        // Convert the fixed canvas to PNG data
        const imgData = fixedCanvas.toDataURL("image/png", 1.0);
        const imgBytes = Uint8Array.from(
          atob(imgData.split(",")[1]!),
          (c) => c.charCodeAt(0),
        );

        // Embed the image in the PDF
        const image = await pdfDoc.embedPng(imgBytes);

        // Add a new page with the slide dimensions
        const page = pdfDoc.addPage([slideWidth, slideHeight]);

        // Draw the image to fill the entire page (no scaling needed since we pre-sized it)
        page.drawImage(image, {
          x: 0,
          y: 0,
          width: slideWidth,
          height: slideHeight,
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

