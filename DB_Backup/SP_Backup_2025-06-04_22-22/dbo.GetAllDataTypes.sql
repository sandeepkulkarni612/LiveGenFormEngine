CREATE PROCEDURE [dbo].[GetAllDataTypes]

AS

BEGIN

    SET NOCOUNT ON;



    SELECT DataTypeID, DataTypeName, [Description], SampleValue

    FROM DataType;

END;
GO

