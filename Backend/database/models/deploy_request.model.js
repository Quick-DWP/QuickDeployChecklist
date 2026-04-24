export default (sequelize, DataTypes, schemas, choices, hooks) => {
    return sequelize.define(
        "DeployRequests",
        {
            id: {
                type: DataTypes.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                comment: "Auto-running primary key",
            },
            name: {
                type: DataTypes.STRING,
                allowNull: false,
            },
            system: {
                type: DataTypes.STRING,
                allowNull: false,
                validate: {
                    isIn: [choices.deploy_request_system],
                },
            },
            module: {
                type: DataTypes.STRING,
                allowNull: false,
            },
            environment: {
                type: DataTypes.STRING,
                allowNull: false,
                validate: {
                    isValidEnvironment(value) {
                        const parts = String(value || "")
                            .split(",")
                            .map((item) => item.trim())
                            .filter(Boolean);

                        if (parts.length === 0) {
                            throw new Error("environment must include at least one value");
                        }

                        const hasInvalidValue = parts.some((item) => !choices.deploy_request_environment.includes(item));
                        if (hasInvalidValue) {
                            throw new Error("environment contains invalid value");
                        }
                    },
                },
            },
            version_no: {
                type: DataTypes.STRING,
                allowNull: false,
            },
            deployment_type: {
                type: DataTypes.STRING,
                allowNull: false,
                validate: {
                    isIn: [choices.deploy_request_type],
                },
            },
            description: {
                type: DataTypes.TEXT,
                allowNull: false,
            },
            change_impact: {
                type: DataTypes.ARRAY(DataTypes.STRING),
                allowNull: false,
                defaultValue: [],
                validate: {
                    isValidImpact(values) {
                        if (!Array.isArray(values) || values.length === 0) {
                            throw new Error("change_impact must be a non-empty array");
                        }

                        const hasInvalidValue = values.some((item) => !choices.deploy_request_change_impact.includes(item));
                        if (hasInvalidValue) {
                            throw new Error("change_impact contains invalid value");
                        }
                    },
                },
            },
            is_db_changed: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            db_default_handled: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
                comment: "Required when is_db_changed = true",
            },
            old_data_compatible: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            logic_impact: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            has_fallback_logic: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            report_tested_old_data: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            test_new_data: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            test_old_data: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            regression_tested: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
            },
            sa_is_db_changed: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            sa_old_data_compatible: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            sa_logic_impact: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            sa_has_fallback_logic: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            sa_report_tested_old_data: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            sa_test_new_data: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            sa_test_old_data: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            sa_regression_tested: {
                type: DataTypes.BOOLEAN,
                allowNull: true,
            },
            risk_level: {
                type: DataTypes.STRING,
                allowNull: false,
                validate: {
                    isIn: [choices.deploy_request_risk_level],
                },
            },
            rollback_plan: {
                type: DataTypes.TEXT,
                allowNull: false,
            },
            status: {
                type: DataTypes.STRING,
                allowNull: false,
                defaultValue: "Draft",
                validate: {
                    isIn: [choices.deploy_request_status],
                },
            },
            requested_by: {
                type: DataTypes.STRING,
                allowNull: false,
                references: {
                    model: {
                        tableName: "users",
                        schema: schemas.project,
                    },
                    key: "id",
                },
            },
            requested_date: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            sa_review_by: {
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
            sa_review_date: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            lead_tech_approve_by: {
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
            lead_tech_approve_date: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            approved_by: {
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
            approved_date: {
                type: DataTypes.DATE,
                allowNull: true,
            },
        },
        {
            tableName: "deploy_requests",
            timestamps: false,
            schema: schemas.project,
            hooks: {
                ...(hooks?.deployRequest || {}),
                beforeValidate(instance) {
                    if (instance.is_db_changed === true && instance.db_default_handled === null) {
                        throw new Error("db_default_handled is required when is_db_changed is true");
                    }
                },
            },
        },
    );
};
