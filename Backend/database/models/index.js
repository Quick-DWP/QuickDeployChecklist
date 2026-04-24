import { DataTypes } from "sequelize";
import logMessageModel from "./log_message.model.js";
import logRequestModel from "./log_request.model.js";
import deployRequestModel from "./deploy_request.model.js";
import deployRequestAuditModel from "./deploy_request_audit.model.js";
import userModel from "./user.model.js";

export default function initModels(sequelize, schema) {
    const choices = {
        log_messages_level: ["info", "warning", "error"],
        deploy_request_system: ["Power Apps", "BC", "Integration"],
        deploy_request_environment: ["Dev", "UAT", "Prod"],
        deploy_request_type: ["Hotfix", "Minor", "Major"],
        deploy_request_change_impact: ["Code", "DB", "Report", "Integration"],
        deploy_request_risk_level: ["Low", "Med", "High"],
        deploy_request_status: ["Draft", "SA Review", "Tech Lead Review", "PM Review", "Dev Deploy", "SA Recheck", "Completed", "Rejected"],
        deploy_request_audit_action: ["created", "sa_checklist_submitted", "updated"],
        user_role: ["Dev", "SA", "Tech Lead", "PM", "Admin"],
    };

    const hooks = {
        // tableXX: {
        //     beforeSave(instance) {
        //         XXX
        //     },
        // },
        
    };

    const LogMessages = logMessageModel(sequelize, DataTypes, schema, choices, hooks);
    const LogRequests = logRequestModel(sequelize, DataTypes, schema, choices, hooks);
    const DeployRequests = deployRequestModel(sequelize, DataTypes, schema, choices, hooks);
    const DeployRequestAudits = deployRequestAuditModel(sequelize, DataTypes, schema, choices, hooks);
    const Users = userModel(sequelize, DataTypes, schema, choices, hooks);

    Users.hasMany(DeployRequests, {
        foreignKey: "requested_by",
        as: "requestedDeployRequests",
    });
    Users.hasMany(DeployRequests, {
        foreignKey: "sa_review_by",
        as: "saReviewedDeployRequests",
    });
    Users.hasMany(DeployRequests, {
        foreignKey: "lead_tech_approve_by",
        as: "techLeadApprovedDeployRequests",
    });
    Users.hasMany(DeployRequests, {
        foreignKey: "approved_by",
        as: "pmApprovedDeployRequests",
    });

    DeployRequests.belongsTo(Users, {
        foreignKey: "requested_by",
        as: "requester",
    });
    DeployRequests.belongsTo(Users, {
        foreignKey: "sa_review_by",
        as: "saReviewer",
    });
    DeployRequests.belongsTo(Users, {
        foreignKey: "lead_tech_approve_by",
        as: "techLeadApprover",
    });
    DeployRequests.belongsTo(Users, {
        foreignKey: "approved_by",
        as: "pmApprover",
    });

    DeployRequests.hasMany(DeployRequestAudits, {
        foreignKey: "request_id",
        as: "audits",
    });
    DeployRequestAudits.belongsTo(DeployRequests, {
        foreignKey: "request_id",
        as: "request",
    });

    Users.hasMany(DeployRequestAudits, {
        foreignKey: "actor",
        as: "auditActions",
    });
    DeployRequestAudits.belongsTo(Users, {
        foreignKey: "actor",
        as: "actorUser",
    });

    return {
        models: {
            LogMessages,
            LogRequests,
            DeployRequests,
            DeployRequestAudits,
            Users,
        },
        choices,
    };
}
