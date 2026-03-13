CREATE PROCEDURE [dbo].[EmailJobsData]

AS

BEGIN

    -- Set NOCOUNT ON to prevent extra result sets from interfering with SELECT statements.

    SET NOCOUNT ON;



	SELECT Top 1 [RecipientEmail] , [Subject] , [EmailContent] , [RetryCount], [RecordId], [Status] FROM EmailJobs Where [Status] = 'Pending'



END;





 --EXEC [dbo].[EmailJobsData]
GO

