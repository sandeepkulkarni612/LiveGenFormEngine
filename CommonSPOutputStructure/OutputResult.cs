//namespace ServerApplicationV1.CommonSPOutputStructure
//{
//    public class OutputResult
//    {

//    }
//}

//using java.util;

//CREATE PROCEDURE[dbo].[usp_CommonOperation]
//    @InputParam1 NVARCHAR(100),
//    @InputParam2 INT,
//    -- Add more input parameters as needed

//    -- Output / Return fields
//    @ResultId INT OUTPUT,
//    @ResultGuid UNIQUEIDENTIFIER OUTPUT,
//    @ResultStatus NVARCHAR(50) OUTPUT,
//    @ResultMessage NVARCHAR(MAX) OUTPUT
//AS
//BEGIN
//    SET NOCOUNT ON;

//BEGIN TRY
//        -- Initialize outputs
//        SET @ResultId = NULL;
//        SET @ResultGuid = NEWID(); --Or assign based on business logic
//        SET @ResultStatus = 'SUCCESS';
//        SET @ResultMessage = 'Operation completed successfully.';

//        --Your business logic here
//        -- Example: Insert or update logic
//        /*
//        INSERT INTO YourTable (Column1, Column2)
//        VALUES (@InputParam1, @InputParam2);

//        SET @ResultId = SCOPE_IDENTITY();
//        */

//        -- Simulated logic
//        SET @ResultId = 1001; --For example
//    END TRY
//    BEGIN CATCH
//        SET @ResultStatus = 'FAILURE';
//        SET @ResultMessage = ERROR_MESSAGE();
//        SET @ResultId = NULL;
//        SET @ResultGuid = NULL;
//    END CATCH
//END

