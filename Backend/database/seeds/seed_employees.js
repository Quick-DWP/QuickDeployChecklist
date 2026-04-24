import { log } from "../../lib/utility.js";
import { Op } from "sequelize";

const EMPLOYEES = [
    { id: "Q63-041", name: "นายคาวี  สวัสดิ์รักษ์", search_name: "KAVEE SAWATRAK", email: "kavee@quick-transformation.com", role: "PM" },
    { id: "Q65-065", name: "นายภวิศ เนาวประดิษฐ์", search_name: "BHAVIT NAOWAPRADIT", email: "bhavit@quick-transformation.com", role: "Tech Lead" },
    { id: "Q65-066", name: "นายธีระพงษ์ สุทธิประภา", search_name: "TEERAPONG SUTTIPRAPA", email: "teerapong@quick-transformation.com", role: "Dev" },
    { id: "Q66-106", name: "นายภูมิรัฐ  เลิบไธสง", search_name: "BHUMIRATH LERBTHAISONG", email: "bhumirath@quick-transformation.com", role: "Dev" },
    { id: "Q67-111", name: "นางสาวกนกพร  พละแสน", search_name: "KANOKPORN PARESAEN", email: "kanokporn@quick-transformation.com", role: "SA" },
    { id: "Q67-119", name: "นายชยณัฎฐ์  สิทธิสารวัฒนชัย", search_name: "CHAYANAT SITTISARNWATTANACHAI", email: "chayanat@quick-transformation.com", role: "SA" },
    { id: "Q68-145", name: "นางสาวญาณินท์  เพ็งอ้น", search_name: "YANIN PENGAON", email: "yanin@quick-transformation.com", role: "SA" },
    { id: "Q68-148", name: "นายเอกราช  ปาลกะวงษ์", search_name: "EKKARACH PALAKAWONG", email: "ekkarach@quick-transformation.com", role: "Dev" },
    { id: "Q69-171", name: "นายรัตน์นริศ  จำนง", search_name: "RATNARIT JUMNONG", email: "ratnarit@quick-transformation.com", role: "Dev" },
];

export default async function seedEmployees(db, options = {}) {
    if (!db?.Users) {
        return;
    }

    const forceSync = options.forceSync === true;

    const rows = EMPLOYEES.map((employee) => ({
        id: employee.id,
        name: employee.name,
        search_name: employee.search_name,
        email: String(employee.email || "").trim().toLowerCase(),
        role: employee.role,
    }));

    if (forceSync) {
        const keepIds = rows.map((item) => item.id);
        const removedRows = await db.Users.destroy({
            where: {
                id: {
                    [Op.notIn]: keepIds,
                },
            },
        });

        for (const row of rows) {
            await db.Users.upsert(row);
        }

        await log(`seed_employees force-synced ${rows.length} users and removed ${removedRows} out-of-seed row(s)`, import.meta.url);
        return;
    }

    for (const row of rows) {
        await db.Users.upsert(row);
    }
    await log(`seed_employees upserted ${rows.length} users`, import.meta.url);
}
