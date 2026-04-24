export default (sequelize, DataTypes, schemas, choices, hooks) => {
    return sequelize.define(
        "DeployRequestAudits",
        {
            id: {
                type: DataTypes.INTEGER,
                autoIncrement: true,
                primaryKey: true,
            },
            request_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: {
                    model: {
                        tableName: "deploy_requests",
                        schema: schemas.project,
                    },
                    key: "id",
                },
            },
            action: {
                type: DataTypes.STRING,
                allowNull: false,
                validate: {
                    isIn: [choices.deploy_request_audit_action],
                },
            },
            actor: {
                type: DataTypes.STRING,
                allowNull: true,
                references: {
                    model: {
                        tableName: "users",
                        schema: schemas.project,
                    },
                    key: "id",
                },
            },
            action_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            requested_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            completed_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            assigned_to: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            action_status: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            comment: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            description: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            from_status: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            to_status: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            changes: {
                type: DataTypes.JSONB,
                allowNull: true,
            },
        },
        {
            tableName: "deploy_request_audits",
            timestamps: false,
            schema: schemas.project,
            indexes: [
                {
                    fields: ["request_id", "action_at"],
                },
            ],
            hooks: hooks?.deployRequestAudit || {},
        },
    );
};
