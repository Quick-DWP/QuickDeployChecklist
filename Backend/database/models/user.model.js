export default (sequelize, DataTypes, schemas, choices, hooks) => {
    return sequelize.define(
        "Users",
        {
            id: {
                type: DataTypes.STRING,
                primaryKey: true,
                allowNull: false,
                comment: "Employee code (e.g., Q63-041)",
            },
            name: {
                type: DataTypes.STRING,
                allowNull: false,
            },
            search_name: {
                type: DataTypes.STRING,
                allowNull: true,
                comment: "Uppercase searchable alias name",
            },
            email: {
                type: DataTypes.STRING,
                allowNull: false,
                unique: true,
                validate: {
                    isEmail: true,
                },
            },
            role: {
                type: DataTypes.STRING,
                allowNull: false,
                validate: {
                    isIn: [choices.user_role],
                },
            },
        },
        {
            tableName: "users",
            timestamps: false,
            schema: schemas.project,
            hooks: hooks?.user || {},
        },
    );
};
