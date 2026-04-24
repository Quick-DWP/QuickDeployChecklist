import { Sequelize } from "sequelize";
import { loadConfig, log, logQuery } from "../lib/utility.js";

const config = loadConfig();

import initModels from "./models/index.js";
import seedEmployees from "./seeds/seed_employees.js";

const dbConfig = config.database.connection;

async function ensureConstraint(queryInterface, table, options) {
    try {
        await queryInterface.addConstraint(table, options);
    } catch (error) {
        const message = String(error?.message || "");
        const alreadyExists =
            error?.original?.code === "42710" ||
            message.includes("already exists") ||
            message.includes("constraint") && message.includes("exists");

        if (!alreadyExists) {
            throw error;
        }
    }
}

async function ensureForeignKeyConstraints(sequelize, schemas) {
    const queryInterface = sequelize.getQueryInterface();

    const usersTable = {
        schema: schemas.project,
        tableName: "users",
    };
    const deployRequestsTable = {
        schema: schemas.project,
        tableName: "deploy_requests",
    };
    const deployRequestAuditsTable = {
        schema: schemas.project,
        tableName: "deploy_request_audits",
    };

    await ensureConstraint(queryInterface, deployRequestsTable, {
        type: "foreign key",
        fields: ["requested_by"],
        name: "fk_deploy_requests_requested_by_users_id",
        references: {
            table: usersTable,
            field: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
    });

    await ensureConstraint(queryInterface, deployRequestsTable, {
        type: "foreign key",
        fields: ["sa_review_by"],
        name: "fk_deploy_requests_sa_review_by_users_id",
        references: {
            table: usersTable,
            field: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
    });

    await ensureConstraint(queryInterface, deployRequestsTable, {
        type: "foreign key",
        fields: ["lead_tech_approve_by"],
        name: "fk_deploy_requests_lead_tech_approve_by_users_id",
        references: {
            table: usersTable,
            field: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
    });

    await ensureConstraint(queryInterface, deployRequestsTable, {
        type: "foreign key",
        fields: ["approved_by"],
        name: "fk_deploy_requests_approved_by_users_id",
        references: {
            table: usersTable,
            field: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
    });

    await ensureConstraint(queryInterface, deployRequestAuditsTable, {
        type: "foreign key",
        fields: ["request_id"],
        name: "fk_deploy_request_audits_request_id_deploy_requests_id",
        references: {
            table: deployRequestsTable,
            field: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
    });

    await ensureConstraint(queryInterface, deployRequestAuditsTable, {
        type: "foreign key",
        fields: ["actor"],
        name: "fk_deploy_request_audits_actor_users_id",
        references: {
            table: usersTable,
            field: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
    });

    await log("Foreign key constraints ensured for deploy request relations", import.meta.url);
}

export async function initDB() {
    const sequelizeLoggingConfig = config.logging?.sequelize || {};
    
    // Create logging function for Sequelize
    const loggingFunction = (sequelizeLoggingConfig.log_to_file || 
                            sequelizeLoggingConfig.log_to_console) 
        ? (query, duration) => {
            logQuery(query, duration);
        }
        : false;

    const sequelize = new Sequelize(
        dbConfig.database,
        dbConfig.username,
        dbConfig.password,
        {
            host: dbConfig.host,
            port: dbConfig.port || 5432,
            dialect: dbConfig.dialect,
            benchmark: sequelizeLoggingConfig.benchmark !== false,
            logging: loggingFunction
        },
    );

    await sequelize.authenticate();
    try {
        await sequelize.createSchema(dbConfig.schemas.project);
    } catch (err) {
        if (err.name !== "SequelizeDatabaseError") {
            throw err;
        }
    }
    const models = initModels(sequelize, dbConfig.schemas);

    await sequelize.sync(config.database.sync);

    const queryInterface = sequelize.getQueryInterface();
    const usersTable = {
        schema: dbConfig.schemas.project,
        tableName: "users",
    };
    const deployRequestAuditsTable = {
        schema: dbConfig.schemas.project,
        tableName: "deploy_request_audits",
    };

    // Keep column changes explicit because database.sync.alter is disabled.
    const usersColumns = await queryInterface.describeTable(usersTable);
    if (!usersColumns.search_name) {
        await queryInterface.addColumn(usersTable, "search_name", {
            type: Sequelize.STRING,
            allowNull: true,
            comment: "Uppercase searchable alias name",
        });
    }

    const auditColumns = await queryInterface.describeTable(deployRequestAuditsTable);
    if (!auditColumns.requested_at) {
        await queryInterface.addColumn(deployRequestAuditsTable, "requested_at", {
            type: Sequelize.DATE,
            allowNull: true,
        });
    }
    if (!auditColumns.completed_at) {
        await queryInterface.addColumn(deployRequestAuditsTable, "completed_at", {
            type: Sequelize.DATE,
            allowNull: true,
        });
    }
    if (!auditColumns.assigned_to) {
        await queryInterface.addColumn(deployRequestAuditsTable, "assigned_to", {
            type: Sequelize.STRING,
            allowNull: true,
        });
    }
    if (!auditColumns.action_status) {
        await queryInterface.addColumn(deployRequestAuditsTable, "action_status", {
            type: Sequelize.STRING,
            allowNull: true,
        });
    }
    if (!auditColumns.comment) {
        await queryInterface.addColumn(deployRequestAuditsTable, "comment", {
            type: Sequelize.TEXT,
            allowNull: true,
        });
    }
    if (!auditColumns.description) {
        await queryInterface.addColumn(deployRequestAuditsTable, "description", {
            type: Sequelize.TEXT,
            allowNull: true,
        });
    }

    const db = {
        sequelize,
        ...models.models,
        choices: models.choices
    };

    await seedEmployees(db, {
        forceSync: config.database?.seed?.force_users_sync === true,
    });

    await ensureForeignKeyConstraints(sequelize, dbConfig.schemas);

    return db;
}
