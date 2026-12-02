import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const idsParam = searchParams.get("ids")?.trim() ?? "";
    const ids = Array.from(
      new Set(
        idsParam
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      )
    );

    if (ids.length === 0) {
      return NextResponse.json([]);
    }

    if (ids.length > 12) {
      return NextResponse.json({ error: "Too many training ids" }, { status: 400 });
    }

    let programs;
    try {
      programs = await db.trainingProgram.findMany({
        where: { id: { in: ids }, isActive: true },
        select: {
          id: true,
          title: true,
          price: true,
          image: true,
          totalHours: true,
          days: true,
        },
      });
    } catch (error: any) {
      if (
        error?.code === "P2021" ||
        error?.message?.includes("does not exist") ||
        error?.message?.includes("TrainingProgram")
      ) {
        return NextResponse.json([]);
      }
      throw error;
    }

    const byId = new Map(programs.map((program) => [program.id, program]));
    const ordered = ids
      .map((id) => byId.get(id))
      .filter((program): program is (typeof programs)[number] => Boolean(program))
      .map((program) => ({
        id: program.id,
        title: program.title,
        price: Number(program.price),
        image: program.image,
        totalHours: program.totalHours,
        days: program.days
          ? Array.isArray(program.days)
            ? program.days
            : JSON.parse(program.days as string)
          : null,
      }));

    return NextResponse.json(ordered);
  } catch (error) {
    console.error("Failed to fetch trainings by ids:", error);
    return NextResponse.json({ error: "Failed to fetch trainings" }, { status: 500 });
  }
}
