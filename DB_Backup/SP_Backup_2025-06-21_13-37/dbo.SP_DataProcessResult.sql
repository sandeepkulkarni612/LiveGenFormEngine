CREATE PROCEDURE [dbo].[SP_DataProcessResult]

    @ResultId INT = NULL,

    @ResultGuid UNIQUEIDENTIFIER = NULL,

    @ResultStatus NVARCHAR(50) = NULL,

    @ResultMessage NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;



    -- You can add logic here if needed, otherwise just return the result

    SELECT 

        @ResultId AS ResultId,

        @ResultGuid AS ResultGuid,

        @ResultStatus AS ResultStatus,

        @ResultMessage AS ResultMessage;

END
GO

