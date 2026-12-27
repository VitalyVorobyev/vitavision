import type { GalleryImage } from "./editorTypes";

export const SAMPLE_GALLERY_IMAGES: GalleryImage[] = [
    {
        id: "sample-chessboard",
        src: "/chessboard.png",
        name: "Chessboard",
        sampleId: "chessboard",
        recommendedAlgorithms: ["Chessboard", "ChESS Corners"],
    },
    {
        id: "sample-charuco",
        src: "/charuco.png",
        name: "ChArUco",
        sampleId: "charuco",
        recommendedAlgorithms: ["ChArUco"],
    },
    {
        id: "sample-markerboard",
        src: "/markerboard.png",
        name: "Marker Board",
        sampleId: "markerboard",
        recommendedAlgorithms: ["Marker Board"],
    },
    {
        id: "sample-ringgrid",
        src: "/ringgrid.png",
        name: "Ring Grid",
        sampleId: "ringgrid",
        recommendedAlgorithms: ["Ring Grid", "Radial Symmetry"],
    },
    {
        id: "sample-ringgrid-plain",
        src: "/ringgrid-plain.png",
        name: "Plain Ring Grid (rendered)",
        sampleId: "ringgrid-plain",
        recommendedAlgorithms: ["Ring Grid"],
    },
    {
        id: "sample-puzzleboard",
        src: "/author_like_oblique.png",
        name: "PuzzleBoard",
        sampleId: "puzzleboard",
        recommendedAlgorithms: ["PuzzleBoard"],
    },
    {
        id: "sample-puzzlepole",
        src: "/puzzlepole.png",
        name: "PuzzlePole (rendered)",
        sampleId: "puzzlepole",
        recommendedAlgorithms: ["PuzzlePole"],
    },
    {
        id: "sample-parts",
        src: "/parts.png",
        name: "Brackets (rendered)",
        sampleId: "parts",
        recommendedAlgorithms: ["Template Match", "Shape Match"],
    },
    {
        id: "sample-plate",
        src: "/plate.png",
        name: "Machined Plate (rendered)",
        sampleId: "plate",
        recommendedAlgorithms: ["Caliper"],
    },
    {
        id: "sample-laser",
        src: "/laser.png",
        name: "Laser Line (rendered)",
        sampleId: "laser",
        recommendedAlgorithms: ["Laser Stripe"],
    },
];
